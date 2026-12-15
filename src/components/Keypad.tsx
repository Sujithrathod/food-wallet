import { StyleSheet, Text, View } from 'react-native';
import { C } from '../theme';
import PressableScale from './PressableScale';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'];

/** Applies one keypad press to the typed amount (max 6 digits, no leading zeros). */
export function applyKey(text: string, k: string): string {
  if (k === '⌫') return text.slice(0, -1);
  return (text + k).replace(/^0+(?=\d)/, '').slice(0, 6);
}

export default function Keypad({ onKey }: { onKey: (k: string) => void }) {
  return (
    <View style={styles.keys}>
      {KEYS.map((k) => (
        <PressableScale key={k} onPress={() => onKey(k)} containerStyle={styles.cell} style={styles.key}>
          <Text style={styles.keyText}>{k}</Text>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  keys: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 14, rowGap: 8 },
  cell: { width: '32%' },
  key: { height: 52, borderRadius: 14, backgroundColor: C.key, alignItems: 'center', justifyContent: 'center' },
  keyText: { color: C.text, fontSize: 22, fontWeight: '500' },
});
