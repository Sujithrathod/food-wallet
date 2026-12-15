import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DayRow } from '../budget';
import { C } from '../theme';

const BAR_W = 14;
const GAP = 10;
const MAX_H = 110;
const LABEL_H = 22;

type Props = { rows: DayRow[]; daysInMonth: number; allowance: number; onSelect: (row: DayRow) => void };

function Bar({ row, day, isToday, height, delay, onPress }: {
  row?: DayRow;
  day: number;
  isToday: boolean;
  height: number;
  delay: number;
  onPress?: () => void;
}) {
  const h = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(h, { toValue: height, duration: 600, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [height, delay, h]);

  const color = !row || (!row.logged && row.allowance === 0) ? C.line : !row.logged ? C.pending : row.spent > row.allowance ? C.bad : C.good;

  return (
    <Pressable
      disabled={!row || row.allowance === 0}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={{ width: BAR_W + GAP, alignItems: 'center' }}
      hitSlop={{ top: 10, bottom: 10 }}
    >
      <View style={{ height: MAX_H, justifyContent: 'flex-end' }}>
        <Animated.View style={{ width: BAR_W, height: h, borderRadius: 5, backgroundColor: color }} />
      </View>
      <View style={[styles.dayWrap, isToday && styles.today]}>
        <Text style={[styles.day, isToday && styles.todayText, !row && { color: C.faint }]}>{day}</Text>
      </View>
    </Pressable>
  );
}

export default function MonthBars({ rows, daysInMonth, allowance, onSelect }: Props) {
  const scroll = useRef<ScrollViewInstance>(null);
  const maxSpent = Math.max(allowance * 1.3, ...rows.map((r) => r.spent), ...rows.map((r) => r.allowance * 1.3));
  const scaleH = (v: number) => Math.max(4, (v / maxSpent) * MAX_H);
  const lineY = (allowance / maxSpent) * MAX_H;
  const todayIdx = rows.length - 1;

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      onContentSizeChange={() => scroll.current?.scrollTo({ x: Math.max(0, todayIdx * (BAR_W + GAP) - 150), animated: false })}
    >
      <View>
        <View style={[styles.line, { bottom: LABEL_H + lineY }]} />
        <View style={{ flexDirection: 'row' }}>
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const row = rows[i];
            return (
              <Bar
                key={i}
                row={row}
                day={i + 1}
                isToday={i === todayIdx}
                height={row?.logged ? scaleH(row.spent) : 4}
                delay={i * 15}
                onPress={row ? () => onSelect(row) : undefined}
              />
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dayWrap: { height: LABEL_H - 4, minWidth: 20, marginTop: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  today: { backgroundColor: C.ink },
  day: { fontSize: 10, color: C.sub, fontWeight: '600', fontVariant: ['tabular-nums'] },
  todayText: { color: '#fff' },
  line: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.faint, zIndex: 1 },
});
