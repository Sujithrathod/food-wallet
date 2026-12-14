import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DAILY_ALLOWANCE, DayRow, formatINR } from '../budget';
import { C, ND } from '../theme';
import PressableScale from './PressableScale';

const { height: SH } = Dimensions.get('window');

type Props = {
  visible: boolean;
  row: DayRow | null;
  title: string;
  isLastDayOfMonth: boolean;
  onClose: () => void;
  onSave: (amount: number) => void;
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'];
const QUICK = [50, 100, 150, 250];

export default function SpendSheet({ visible, row, title, isLastDayOfMonth, onClose, onSave }: Props) {
  const [text, setText] = useState('');
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setText(row?.logged ? String(row.spent) : '');
      slide.setValue(0);
      Animated.timing(slide, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
    }
  }, [visible, row, slide]);

  const amount = Number(text || '0');
  const available = row?.available ?? DAILY_ALLOWANCE;
  const left = available - amount;
  const tomorrow = isLastDayOfMonth ? DAILY_ALLOWANCE : left + DAILY_ALLOWANCE;
  const over = left < 0;

  const press = (k: string) => {
    if (k === '⌫') return setText((t) => t.slice(0, -1));
    setText((t) => (t + k).replace(/^0+(?=\d)/, '').slice(0, 6));
  };
  const add = (n: number) => setText((t) => String(Math.min(999999, Number(t || '0') + n)));

  if (!row) return null;
  const dateLabel = new Date(row.key + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <Animated.View
        style={[styles.sheet, { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [SH * 0.6, 0] }) }] }]}
      >
        <View style={styles.handle} />
        <Text style={styles.date}>{dateLabel}</Text>
        <Text style={styles.title}>{title}</Text>

        <Text style={[styles.amount, !text && { color: C.faint }]}>₹{amount.toLocaleString('en-IN')}</Text>
        <Text style={styles.available}>Available {formatINR(available)}</Text>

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
            <Text style={[styles.previewValue, { color: tomorrow < DAILY_ALLOWANCE ? C.bad : C.text }]}>{formatINR(tomorrow)}</Text>
          </View>
        </View>

        <View style={styles.keys}>
          {KEYS.map((k) => (
            <PressableScale key={k} onPress={() => press(k)} containerStyle={styles.keyCell} style={styles.key}>
              <Text style={styles.keyText}>{k}</Text>
            </PressableScale>
          ))}
        </View>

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
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(21,20,26,0.4)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
  },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 16 },
  date: { color: C.sub, fontSize: 13, textAlign: 'center' },
  title: { color: C.text, fontSize: 18, fontWeight: '700', textAlign: 'center', marginTop: 2 },
  amount: { color: C.text, fontSize: 48, fontWeight: '700', textAlign: 'center', marginTop: 14, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  available: { color: C.sub, fontSize: 13, textAlign: 'center' },
  quickRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 14 },
  chip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.line },
  chipText: { color: C.text, fontWeight: '600', fontSize: 13 },
  preview: { marginTop: 16, paddingVertical: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  previewLabel: { color: C.sub, fontSize: 14 },
  previewValue: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  keys: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 14, rowGap: 8 },
  keyCell: { width: '32%' },
  key: { height: 52, borderRadius: 14, backgroundColor: C.key, alignItems: 'center', justifyContent: 'center' },
  keyText: { color: C.text, fontSize: 22, fontWeight: '500' },
  save: { marginTop: 14, height: 54, borderRadius: 16, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
