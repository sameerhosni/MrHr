import { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, Easing } from 'react-native';
import { colors, radius, spacing, typography } from '../lib/theme';

export function MilestoneToast({
  label,
  points,
  onDone,
}: {
  label: string;
  points: number;
  onDone: () => void;
}) {
  const translate = useRef(new Animated.Value(-80)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translate, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translate, { toValue: -80, duration: 220, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start(() => onDone());
    }, 2400);
    return () => clearTimeout(t);
  }, [translate, opacity, onDone]);

  return (
    <Animated.View style={[styles.toast, { transform: [{ translateY: translate }], opacity }]}>
      <Text style={styles.points}>+{points}</Text>
      <Text style={styles.label}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: 48,
    alignSelf: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    zIndex: 1000,
  },
  points: { color: '#fff', fontWeight: typography.weights.bold, fontSize: typography.sizes.lg },
  label: { color: '#fff', fontWeight: typography.weights.medium },
});
