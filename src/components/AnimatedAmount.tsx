import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleProp, Text, TextStyle } from 'react-native';
import { formatINR } from '../budget';

/** Rolls the number up/down to its new value. */
export default function AnimatedAmount({ value, style }: { value: number; style?: StyleProp<TextStyle> }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(v));
    return () => anim.removeListener(id);
  }, [anim]);

  useEffect(() => {
    Animated.timing(anim, { toValue: value, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, anim]);

  return <Text style={style}>{formatINR(shown)}</Text>;
}
