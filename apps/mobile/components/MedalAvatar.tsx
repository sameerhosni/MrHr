import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography } from '../lib/theme';

const MEDAL_COLORS: Record<1 | 2 | 3, string> = {
  1: '#F59E0B', // gold
  2: '#94A3B8', // silver
  3: '#B45309', // bronze
};

/**
 * Round avatar with a medal disc tucked at the bottom centre.
 * Used by the Leaderboard top-3 podium row.
 */
export function MedalAvatar({
  initials,
  rank,
  size = 64,
}: {
  initials: string;
  rank: 1 | 2 | 3;
  size?: number;
}) {
  const ring = MEDAL_COLORS[rank];
  return (
    <View style={[styles.wrap, { width: size + 8, height: size + 14 }]}>
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: ring,
            borderWidth: 3,
          },
        ]}
      >
        <Text style={[styles.initials, { fontSize: size * 0.34 }]}>{initials}</Text>
      </View>
      <View style={[styles.medal, { backgroundColor: ring }]}>
        {rank === 1 ? (
          <Ionicons name="star" size={10} color="#fff" />
        ) : (
          <Text style={styles.medalNum}>{rank}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'flex-start' },
  circle: {
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  medal: {
    position: 'absolute',
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  medalNum: {
    color: '#fff',
    fontSize: 11,
    fontWeight: typography.weights.bold,
  },
});
