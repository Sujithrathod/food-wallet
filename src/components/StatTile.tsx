import { StyleSheet, Text, View } from 'react-native';
import { C, card } from '../theme';
import AnimatedAmount from './AnimatedAmount';

type Props = { label: string; value: number; hint: string; tone?: 'good' | 'bad' | 'neutral' };

export default function StatTile({ label, value, hint, tone = 'neutral' }: Props) {
  const color = tone === 'good' ? C.good : tone === 'bad' ? C.bad : C.text;
  return (
    <View style={styles.tile}>
      <Text style={styles.label}>{label}</Text>
      <AnimatedAmount value={value} style={[styles.value, { color }]} />
      <Text style={styles.hint} numberOfLines={1}>
        {hint}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { ...card, flex: 1, paddingVertical: 14, paddingHorizontal: 14 },
  label: { color: C.sub, fontSize: 12, fontWeight: '600' },
  value: { fontSize: 20, fontWeight: '700', marginTop: 6, letterSpacing: -0.3 },
  hint: { color: C.faint, fontSize: 11, marginTop: 2 },
});
