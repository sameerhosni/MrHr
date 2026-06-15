import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { HeroIcon } from '../components/HeroIcon';
import { Pill } from '../components/Pill';
import { api } from '../lib/api';

type Method = {
  key: 'fingerprint' | 'face' | 'voice';
  titleKey: string;
  subKey: string;
  icon: 'finger-print' | 'happy-outline' | 'mic-outline';
  href: string;
};

type BiometricStatus = {
  methods: Array<{ kind: Method['key']; enrolled: boolean }>;
  activeCount: number;
};

const METHODS: Method[] = [
  { key: 'fingerprint', titleKey: 'biometric.fingerTitle', subKey: 'biometric.fingerSub', icon: 'finger-print', href: '/biometric-setup' },
  { key: 'face', titleKey: 'biometric.faceTitle', subKey: 'biometric.faceSub', icon: 'happy-outline', href: '/face-setup' },
  { key: 'voice', titleKey: 'biometric.voiceTitle', subKey: 'biometric.voiceSub', icon: 'mic-outline', href: '/voice-setup' },
];

/**
 * Mockup 6 — Enhance security.
 * Hero card per method (icon + title + sub + CTA chip / active pill),
 * generous whitespace, no flat list rows.
 */
export default function EnhanceSecurity() {
  const { t } = useTranslation();
  const { data, refetch } = useQuery({
    queryKey: ['biometrics'],
    queryFn: () => api<BiometricStatus>('/api/biometrics'),
  });
  const enrolledByMethod = new Map((data?.methods ?? []).map((method) => [method.kind, method.enrolled]));

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('menu.enhance')} />
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{t('biometric.enhanceTitle')}</Text>
        <Text style={styles.sub}>{t('biometric.enhanceSub')}</Text>

        <View style={styles.cards}>
          {METHODS.map((m) => {
            const enrolled = enrolledByMethod.get(m.key) === true;
            return (
              <Pressable
                key={m.key}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
                onPress={() => router.push(m.href as any)}
              >
                <View style={styles.cardHeader}>
                  <HeroIcon name={m.icon} size={28} haloed={false} />
                  {enrolled ? (
                    <Pill text={t('biometric.methodActive')} tone="success" />
                  ) : (
                    <View style={styles.cta}>
                      <Text style={styles.ctaText}>{t('biometric.setUp')}</Text>
                      <Ionicons name="arrow-forward" size={14} color={colors.primary} />
                    </View>
                  )}
                </View>
                <Text style={styles.cardTitle}>{t(m.titleKey)}</Text>
                <Text style={styles.cardSub}>{t(m.subKey)}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  sub: { color: colors.inkMuted, fontSize: typography.sizes.md, lineHeight: 22 },
  cards: { gap: spacing.md, marginTop: spacing.sm },
  card: {
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  cardSub: { color: colors.inkMuted, fontSize: typography.sizes.sm, lineHeight: 20 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.pill,
  },
  ctaText: {
    color: colors.primary,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
  },
});
