import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DayRow, formatINR } from '../budget';
import { C } from '../theme';
import PressableScale from './PressableScale';
import Keypad, { applyKey } from './Keypad';
import Sheet from './Sheet';

type Props = {
  visible: boolean;
  row: DayRow | null;
  title: string;
  isLastDayOfMonth: boolean;
  /** Daily amount on the day after `row`. */
  nextAllowance: number;
  onClose: () => void;
  onSave: (amount: number) => void;
};

const QUICK = [50, 100, 150, 200];

export default function SpendSheet({ visible, row, title, isLastDayOfMonth, nextAllowance, onClose, onSave }: Props) {
  const [text, setText] = useState('');

  useEffect(() => {
    if (visible) setText(row?.logged ? String(row.spent) : '');
  }, [visible, row]);

  if (!row) return null;

  const amount = Number(text || '0');
  const left = row.available - amount;
  const tomorrow = isLastDayOfMonth ? nextAllowance : left + nextAllowance;
  const over = left < 0;
  const add = (n: number) => setText((t) => String(Math.min(999999, Number(t || '0') + n)));
  const dateLabel = new Date(row.key + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.date}>{dateLabel}</Text>
      <Text style={styles.title}>{title}</Text>

      <Text style={[styles.amount, !text && { color: C.faint }]}>₹{amount.toLocaleString('en-IN')}</Text>
      <Text style={styles.available}>Available {formatINR(row.available)}</Text>

      <View style={styles.quickRow}>
        {QUICK.map((q) => (
          <PressableScale key={q} onPress={() => add(q)} style={styles.chip}>
            <Text style={styles.chipText}>+{q}</Text>
          </PressableScale>
        ))}
      </View>

      <View style={styles.preview}>
        <View style={styles.previewRow}>
          <Text style={styles.previewLabel}>{over ? 'Overspent by' : 'Left over'}</Text>
          <Text style={[styles.previewValue, { color: over ? C.bad : C.good }]}>{formatINR(Math.abs(left))}</Text>
        </View>
        <View style={styles.previewRow}>
          <Text style={styles.previewLabel}>{isLastDayOfMonth ? 'New month starts with' : 'Next day you’ll have'}</Text>
          <Text style={[styles.previewValue, { color: tomorrow < nextAllowance ? C.bad : C.text }]}>{formatINR(tomorrow)}</Text>
        </View>
      </View>

      <Keypad onKey={(k) => setText((t) => applyKey(t, k))} />

      <PressableScale
        haptic={false}
        onPress={() => {
          Haptics.notificationAsync(over ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success).catch(() => {});
          onSave(amount);
        }}
        style={styles.save}
      >
        <Text style={styles.saveText}>Save</Text>
      </PressableScale>
    </Sheet>
  );
}

export const sheetStyles = StyleSheet.create({
  date: { color: C.sub, fontSize: 13, textAlign: 'center' },
  title: { color: C.text, fontSize: 18, fontWeight: '700', textAlign: 'center', marginTop: 2 },
  amount: { color: C.text, fontSize: 48, fontWeight: '700', textAlign: 'center', marginTop: 14, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  available: { color: C.sub, fontSize: 13, textAlign: 'center' },
  quickRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.line },
  chipText: { color: C.text, fontWeight: '600', fontSize: 13 },
  preview: { marginTop: 16, paddingVertical: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  previewLabel: { color: C.sub, fontSize: 14 },
  previewValue: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  save: { marginTop: 14, height: 54, borderRadius: 16, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
const styles = sheetStyles;
