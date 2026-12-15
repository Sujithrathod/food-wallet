import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';

import { AllowancePlan, DAILY_ALLOWANCE, DayRow, Entries, dateKey, formatINR, setAllowanceFrom, summarize } from './src/budget';
import { Meta, loadEntries, loadMeta, saveEntries, saveMeta } from './src/storage';
import { ENTER_ACTION_ID, isPastReminderTime, notificationsSupported, setupDailyReminder } from './src/reminder';
import { C, ND, card } from './src/theme';
import AnimatedAmount from './src/components/AnimatedAmount';
import StatTile from './src/components/StatTile';
import MonthBars from './src/components/MonthBars';
import SpendSheet from './src/components/SpendSheet';
import BudgetSheet from './src/components/BudgetSheet';
import PressableScale from './src/components/PressableScale';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Home />
    </SafeAreaProvider>
  );
}

const keyToDate = (key: string) => new Date(key + 'T12:00:00');

function Home() {
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<Entries>({});
  const entriesRef = useRef<Entries>({});
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [sheetKey, setSheetKey] = useState<string | null>(null);
  const [reminderOn, setReminderOn] = useState<boolean | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const meta = useRef<Meta>({});
  const [plan, setPlan] = useState<AllowancePlan>([]);
  const planRef = useRef<AllowancePlan>([]);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const firstRun = loaded && !meta.current.plan;

  // ---- Load data + keep "now" fresh (handles midnight & month change) ----
  useEffect(() => {
    Promise.all([loadEntries(), loadMeta()]).then(([e, m]) => {
      entriesRef.current = e;
      meta.current = m.since ? m : { ...m, since: dateKey(new Date()) };
      if (!m.since) saveMeta(meta.current);
      planRef.current = m.plan ?? [];
      setPlan(planRef.current);
      if (!m.plan) setBudgetOpen(true); // first launch: ask for the daily amount
      setEntries(e);
      setLoaded(true);
    });
    const tick = setInterval(() => setNow(new Date()), 30_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setNow(new Date()));
    return () => {
      clearInterval(tick);
      sub.remove();
    };
  }, []);

  const summary = useMemo(() => summarize(entries, now, plan, meta.current.since), [entries, now, plan]);
  const { today } = summary;

  const showToast = useCallback(
    (text: string) => {
      setToast(text);
      toastAnim.setValue(0);
      Animated.sequence([
        Animated.timing(toastAnim, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
        Animated.delay(2600),
        Animated.timing(toastAnim, { toValue: 0, duration: 200, useNativeDriver: ND }),
      ]).start(() => setToast(null));
    },
    [toastAnim],
  );

  /** Change the daily amount from today onwards (or for everything on first launch). */
  const saveAllowance = useCallback(
    (amount: number) => {
      const wasFirstRun = !meta.current.plan;
      const next = setAllowanceFrom(planRef.current, dateKey(new Date()), amount);
      planRef.current = next;
      setPlan(next);
      meta.current = { ...meta.current, plan: next };
      saveMeta(meta.current);
      setBudgetOpen(false);
      showToast(wasFirstRun ? `All set: ${formatINR(amount)} every day` : `Daily budget is now ${formatINR(amount)}`);
    },
    [showToast],
  );

  /** Store the spend for one day and say what it does to the next day. */
  const saveSpend = useCallback(
    (key: string, amount: number) => {
      const next = { ...entriesRef.current, [key]: amount };
      entriesRef.current = next;
      setEntries(next);
      saveEntries(next);

      const s = summarize(next, keyToDate(key), planRef.current, meta.current.since);
      const left = s.today.closing;
      showToast(
        left < 0
          ? `Overspent by ${formatINR(-left)}. Next day: ${formatINR(s.tomorrowAvailable)}`
          : `Saved ${formatINR(left)}. Next day: ${formatINR(s.tomorrowAvailable)}`,
      );
    },
    [showToast],
  );

  // ---- Daily 8:45 PM reminder ----
  useEffect(() => {
    if (!loaded || !notificationsSupported) return;
    setupDailyReminder()
      .then(setReminderOn)
      .catch(() => setReminderOn(false));

    const handle = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const data = response.notification.request.content.data as { kind?: string } | undefined;
      if (data?.kind !== 'daily_spend') return;
      // Log against the day the reminder fired, even if answered after midnight.
      let ms = response.notification.date;
      if (ms < 1e12) ms *= 1000;
      const key = dateKey(new Date(ms));
      const typed = Number((response.userText ?? '').replace(/[^\d.]/g, ''));
      if (response.actionIdentifier === ENTER_ACTION_ID && response.userText && !Number.isNaN(typed)) {
        saveSpend(key, Math.round(typed));
      } else {
        setSheetKey(key);
      }
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    };

    Notifications.getLastNotificationResponseAsync().then(handle);
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    // Reminder fired while the app is open: refresh the clock so the daily popup opens immediately.
    const received = Notifications.addNotificationReceivedListener((n) => {
      const data = n.request.content.data as { kind?: string } | undefined;
      if (data?.kind === 'daily_spend') setNow(new Date());
    });
    return () => {
      sub.remove();
      received.remove();
    };
  }, [loaded, saveSpend]);

  // ---- Daily popup asking for the price ----
  // After 8:45 PM it asks about today. Before that, if yesterday was never filled in,
  // it asks about yesterday. Each popup shows at most once per day.
  const yesterdayKey = useMemo(() => dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)), [now]);
  useEffect(() => {
    if (!loaded || sheetKey || budgetOpen || !meta.current.plan) return;
    const since = meta.current.since ?? today.key;
    let target: string | null = null;
    if (isPastReminderTime(now) && !today.logged) target = today.key;
    else if (
      today.day > 1 && // yesterday is in this month, so it still affects the balance
      yesterdayKey >= since &&
      entries[yesterdayKey] === undefined
    )
      target = yesterdayKey;
    if (!target) return;

    const stamp = `${target}@${today.key}`;
    if (meta.current.lastPopup === stamp) return;
    meta.current = { ...meta.current, lastPopup: stamp };
    saveMeta(meta.current);
    setSheetKey(target);
  }, [loaded, now, today, sheetKey, entries, yesterdayKey, budgetOpen, plan]);

  // ---- Sheet data (works for any day, including last month's last day) ----
  const sheet = useMemo(() => {
    if (!sheetKey) return null;
    const s = summarize(entries, keyToDate(sheetKey), plan, meta.current.since);
    return { row: s.today, isLast: s.tomorrowIsNewMonth, nextAllowance: s.tomorrowAllowance };
  }, [sheetKey, entries, plan]);

  const over = today.closing < 0;
  const spentPct = today.available > 0 ? Math.min(1, today.spent / today.available) : 1;
  useEffect(() => {
    Animated.timing(progress, { toValue: spentPct, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [spentPct, progress]);

  const daysLeft = summary.daysInMonth - today.day;
  const monthSaved = summary.totalAllowance - summary.totalSpent;
  const dateLine = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 110, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.dateLine}>{dateLine}</Text>
            <Text style={styles.title}>Food budget</Text>
          </View>
          <PressableScale onPress={() => setBudgetOpen(true)} style={styles.pill}>
            <Text style={styles.pillText}>{formatINR(today.allowance)}/day</Text>
            <Text style={styles.pillEdit}>Edit</Text>
          </PressableScale>
        </View>

        {/* Balance card */}
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>{over ? 'Over budget today' : 'Left for today'}</Text>
          <AnimatedAmount value={today.closing} style={[styles.heroAmount, over && { color: '#FF8A80' }]} />

          <View style={styles.track}>
            <Animated.View
              style={[
                styles.fill,
                {
                  backgroundColor: over ? '#FF8A80' : '#7FD1A8',
                  width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                },
              ]}
            />
          </View>

          <View style={styles.heroRow}>
            <Text style={styles.heroMeta}>
              {today.logged
                ? `${formatINR(today.spent)} of ${formatINR(today.available)} spent`
                : `${formatINR(today.available)} available`}
            </Text>
            <Text style={styles.heroMeta}>{daysLeft === 0 ? 'Resets tomorrow' : `Resets in ${daysLeft}d`}</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.tiles}>
          <StatTile
            label="Carried in"
            value={today.carryIn}
            hint={today.day === 1 ? 'New month' : today.key === meta.current.since ? 'First day' : 'From yesterday'}
            tone={today.carryIn < 0 ? 'bad' : today.carryIn > 0 ? 'good' : 'neutral'}
          />
          <StatTile
            label="Next day"
            value={summary.tomorrowAvailable}
            hint={summary.tomorrowIsNewMonth ? 'Month resets' : 'If nothing changes'}
            tone={summary.tomorrowAvailable < summary.tomorrowAllowance ? 'bad' : 'neutral'}
          />
        </View>

        {/* Month */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{summary.monthLabel}</Text>
            <Text style={styles.sectionHint}>Tap a day to edit</Text>
          </View>
          <MonthBars rows={summary.rows} daysInMonth={summary.daysInMonth} allowance={today.allowance} onSelect={(r: DayRow) => setSheetKey(r.key)} />
          <View style={styles.legend}>
            <Legend color={C.good} text="Within daily budget" />
            <Legend color={C.bad} text="Over" />
            <Legend color={C.pending} text="Not logged" />
          </View>
          <View style={styles.totals}>
            <Total label="Budget so far" value={summary.totalAllowance} />
            <Total label="Spent" value={summary.totalSpent} />
            <Total label={monthSaved >= 0 ? 'Saved' : 'Over'} value={Math.abs(monthSaved)} color={monthSaved >= 0 ? C.good : C.bad} />
          </View>
        </View>

        {/* Reminder status */}
        {notificationsSupported && reminderOn !== null && (
          <View style={styles.reminder}>
            <View style={[styles.dot, { backgroundColor: reminderOn ? C.good : C.faint }]} />
            <Text style={styles.reminderText}>
              {reminderOn
                ? 'Reminder every day at 8:45 PM. You can type the amount straight into the notification.'
                : 'Notifications are off. Turn them on in Settings to get the 8:45 PM reminder.'}
            </Text>
          </View>
        )}
        {Platform.OS === 'web' && <Text style={styles.webNote}>Web preview. The 8:45 PM reminder works in the phone app.</Text>}
      </ScrollView>

      {/* Primary action */}
      <View style={[styles.fabWrap, { paddingBottom: insets.bottom + 14 }]}>
        <PressableScale onPress={() => setSheetKey(today.key)} style={styles.fab}>
          <Text style={styles.fabText}>{today.logged ? `Edit today · ${formatINR(today.spent)}` : 'Log today’s spend'}</Text>
        </PressableScale>
      </View>

      {/* Toast */}
      {toast && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toast,
            {
              top: insets.top + 8,
              opacity: toastAnim,
              transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }],
            },
          ]}
        >
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      )}

      <SpendSheet
        visible={!!sheet}
        row={sheet?.row ?? null}
        title={
          sheetKey === today.key
            ? 'How much did you spend today?'
            : sheetKey === yesterdayKey
              ? 'How much did you spend yesterday?'
              : 'Edit this day'
        }
        isLastDayOfMonth={!!sheet?.isLast}
        nextAllowance={sheet?.nextAllowance ?? today.allowance}
        onClose={() => setSheetKey(null)}
        onSave={(amount) => {
          if (sheetKey) saveSpend(sheetKey, amount);
          setSheetKey(null);
        }}
      />

      <BudgetSheet
        visible={budgetOpen}
        current={planRef.current.length ? today.allowance : DAILY_ALLOWANCE}
        firstRun={firstRun}
        onClose={() => setBudgetOpen(false)}
        onSave={saveAllowance}
      />
    </View>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: color }} />
      <Text style={{ color: C.sub, fontSize: 12 }}>{text}</Text>
    </View>
  );
}

function Total({ label, value, color = C.text }: { label: string; value: number; color?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: C.sub, fontSize: 12 }}>{label}</Text>
      <AnimatedAmount value={value} style={{ color, fontSize: 16, fontWeight: '700', marginTop: 2 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'flex-end' },
  dateLine: { color: C.sub, fontSize: 14 },
  title: { color: C.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.6, marginTop: 2 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  pillText: { color: C.text, fontSize: 13, fontWeight: '600' },
  pillEdit: { color: C.good, fontSize: 13, fontWeight: '600' },

  hero: { marginTop: 20, backgroundColor: C.ink, borderRadius: 24, padding: 22 },
  heroLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 14 },
  heroAmount: { color: '#fff', fontSize: 48, fontWeight: '700', letterSpacing: -1.5, marginTop: 4, fontVariant: ['tabular-nums'] },
  track: { marginTop: 18, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  heroMeta: { color: 'rgba(255,255,255,0.6)', fontSize: 13 },

  tiles: { flexDirection: 'row', gap: 12, marginTop: 12 },

  section: { ...card, marginTop: 12, padding: 18 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 },
  sectionTitle: { color: C.text, fontSize: 16, fontWeight: '700' },
  sectionHint: { color: C.faint, fontSize: 12 },
  legend: { flexDirection: 'row', gap: 16, marginTop: 14 },
  totals: { flexDirection: 'row', marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderColor: C.line },

  reminder: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, paddingHorizontal: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  reminderText: { flex: 1, color: C.sub, fontSize: 13, lineHeight: 18 },
  webNote: { color: C.faint, fontSize: 12, textAlign: 'center', marginTop: 18 },

  fabWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: 'rgba(245,244,240,0.92)' },
  fab: { height: 54, borderRadius: 16, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  fabText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  toast: { position: 'absolute', left: 20, right: 20, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14, backgroundColor: C.ink },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
