import { ReactNode, useRef } from 'react';
import { Animated, Pressable, StyleProp, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ND } from '../theme';

type Props = {
  onPress?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Layout style for the outer touch target (e.g. percentage widths). */
  containerStyle?: StyleProp<ViewStyle>;
  disabled?: boolean;
  haptic?: boolean;
};

/** A pressable that shrinks slightly under the finger, with a light haptic tick. */
export default function PressableScale({ onPress, children, style, containerStyle, disabled, haptic = true }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, speed: 40, bounciness: 6, useNativeDriver: ND }).start();
  return (
    <Pressable
      disabled={disabled}
      style={containerStyle}
      onPressIn={() => {
        to(0.97);
        if (haptic) Haptics.selectionAsync().catch(() => {});
      }}
      onPressOut={() => to(1)}
      onPress={onPress}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}
