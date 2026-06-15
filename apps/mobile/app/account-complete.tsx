import { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typography } from '../lib/theme';
import { HeroIcon } from '../components/HeroIcon';

/**
 * Mockup 7 — clean, minimal, green checkmark hero. Auto-advances to /(tabs)
 * after a 1.6 s delight pause so the user feels the moment without having to tap.
 */
export default function AccountComplete() {
  const { t } = useTranslation();

  useEffect(() => {
    const id = setTimeout(() => router.replace('/(tabs)'), 1600);
    return () => clearTimeout(id);
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        <HeroIcon name="checkmark" size={56} color="#fff" bg={colors.success} haloed />
        <Text style={styles.title}>{t('accountComplete.title')}</Text>
        <Text style={styles.sub}>{t('accountComplete.sub')}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  title: {
    fontSize: typography.sizes.display,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  sub: {
    fontSize: typography.sizes.md,
    color: colors.inkMuted,
    textAlign: 'center',
    maxWidth: 320,
  },
});
