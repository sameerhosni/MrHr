import { View, StyleSheet, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../lib/theme';

/**
 * Centered icon inside a soft-tinted circle. The signature "hero" element
 * on every Replit-mockup screen — onboarding, account ready, enhance security,
 * etc. Use a slightly darker tint inside (`tint`) and an outer halo (`halo`).
 */
export function HeroIcon({
  name,
  size = 56,
  color = colors.primary,
  bg = colors.primaryLight,
  haloed = true,
  style,
}: {
  name: keyof typeof Ionicons.glyphMap;
  size?: number;
  color?: string;
  bg?: string;
  haloed?: boolean;
  style?: ViewStyle;
}) {
  const inner = size + 56;
  const outer = inner + 32;
  return (
    <View style={[styles.wrap, { width: outer, height: outer }, style]}>
      {haloed && <View style={[styles.halo, { width: outer, height: outer, backgroundColor: bg, opacity: 0.4 }]} />}
      <View style={[styles.inner, { width: inner, height: inner, borderRadius: inner / 2, backgroundColor: bg }]}>
        <Ionicons name={name} size={size} color={color} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  halo: {
    position: 'absolute',
    borderRadius: 999,
  },
  inner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
