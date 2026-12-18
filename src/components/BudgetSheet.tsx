import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { formatINR } from '../budget';
import { C } from '../theme';
import PressableScale from './PressableScale';
import Keypad, { applyKey } from './Keypad';
import Sheet from './Sheet';
import { sheetStyles as styles } from './SpendSheet';

type Props = {
  visible: boolean;
  current: number;
  /** First launch: the user must confirm an amount before using the app. */
  firstRun: boolean;
  onClose: () => void;
  onSave: (amount: number) => void;
};

const PRESETS = [150, 200, 250, 300, 500];

/** Lets the user choose how much money is added every day. */
export default function BudgetSheet({ visible, current, firstRun, onClose, onSave }: Props) {
  const [text, setText] = useState('');

  useEffect(() => {
    if (visible) setText(String(current));
  }, [visible, current]);

  const amount = Number(text || '0');
  const valid = amount > 0;

  return (
    <Sheet visible={visible} onClose={onClose} dismissable={!firstRun}>
      <Text style={styles.date}>{firstRun ? 'Welcome' : 'Daily budget'}</Text>
      <Text style={styles.title}>How much can you spend on food each day?</Text>

      <Text style={[styles.amount, !valid && { color: C.faint }]}>₹{amount.toLocaleString('en-IN')}</Text>
      <Text style={styles.available}>
        {valid ? `About ${formatINR(amount * 30)} a month` : 'Enter an amount'}
      </Text>

      <View style={styles.quickRow}>
        {PRESETS.map((p) => (
          <PressableScale
            key={p}
            onPress={() => setText(String(p))}
            style={[styles.chip, amount === p && { backgroundColor: C.ink, borderColor: C.ink }]}
          >
            <Text style={[styles.chipText, amount === p && { color: '#fff' }]}>₹{p}</Text>
          </PressableScale>
        ))}
        {/* Custom: clears the amount so the user types their own on the keypad. */}
        <PressableScale
          onPress={() => setText('')}
          style={[styles.chip, !PRESETS.includes(amount) && { backgroundColor: C.ink, borderColor: C.ink }]}
        >
          <Text style={[styles.chipText, !PRESETS.includes(amount) && { color: '#fff' }]}>
            {PRESETS.includes(amount) || !valid ? '+' : `+ ₹${amount}`}
          </Text>
        </PressableScale>
      </View>

      <Text style={{ color: C.sub, fontSize: 13, textAlign: 'center', marginTop: 14, lineHeight: 18 }}>
        {firstRun
          ? 'This amount is added every day. What you don’t spend carries to the next day, and it all resets on the 1st. You can change it anytime.'
          : 'Applies from today. Days before today keep the amount they had.'}
      </Text>

      <Keypad onKey={(k) => setText((t) => applyKey(t, k))} />

      <PressableScale
        haptic={false}
        disabled={!valid}
        onPress={() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          onSave(amount);
        }}
        style={[styles.save, !valid && { opacity: 0.4 }]}
      >
        <Text style={styles.saveText}>{firstRun ? 'Start' : 'Save'}</Text>
      </PressableScale>
    </Sheet>
  );
}
