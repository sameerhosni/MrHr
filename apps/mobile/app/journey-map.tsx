import { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typography } from '../lib/theme';
import { api } from '../lib/api';
import { JourneyMapSvg } from '../components/JourneyMapSvg';
import { canonicalizeJourney, type JourneyResponse } from '../context/AppContext';

function milestoneI18nKey(id: string) {
  const keyMap: Record<string, string> = {
    'account-created': 'account_created',
    'location-access': 'location_access',
    'check-in': 'check_in',
    'check-out': 'check_out',
    'enhance-security': 'enhance_security',
    'adding-members': 'adding_members',
    'exchange-points': 'exchange_points',
    'first-challenge': 'first_challenge',
    'team-leader-check': 'team_leader_check',
    'login-authentica': 'login_authentica',
    'fingerprint-setup': 'fingerprint_setup',
    'full-security-unlocked': 'full_security_unlocked',
    'location-setup': 'location_setup',
    'first-checkin': 'first_check_in',
    'add-team-members': 'add_team_members',
    'beacon-device': 'connect_beacon',
    'first-team-report': 'first_team_report',
    'weekly-digest-setup': 'weekly_digest_setup',
  };
  return keyMap[id] ?? id.replace(/-/g, '_');
}

/**
 * Replit-parity journey map — dark navy bottom-sheet vibe rendered as a
 * full-screen route. Header (greeting + total points pill), thin amber
 * progress bar, the SVG road map, "Continue" CTA back to home.
 */
export default function JourneyMap() {
  const { t } = useTranslation();
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(30)).current;
  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)');
  };

  const { data } = useQuery({
    queryKey: ['journey'],
    queryFn: () => api<JourneyResponse>('/api/journey/me'),
  });

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(slide, { toValue: 0, tension: 70, friction: 12, useNativeDriver: true }),
    ]).start();
  }, [fade, slide]);

  const milestones = data ? canonicalizeJourney(data).milestones : [];
  const total = milestones.length;
  const done = milestones.filter((m) => m.completed).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const totalPoints = data?.totalPoints ?? 0;

  // Transform milestones to match JourneyMapSvg expected format
  const svgMilestones = milestones.map(m => ({
    key: m.id,
    label: t(`journey.milestones.${milestoneI18nKey(m.id)}`, { defaultValue: m.title }),
    points: m.points,
    completed: m.completed,
  }));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={handleBack} hitSlop={10} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('journey.mapTitle')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <Animated.View style={[styles.body, { opacity: fade, transform: [{ translateY: slide }] }]}>
        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('journey.heroTitle')}</Text>
            <Text style={styles.subtitle}>{t('journey.headerSub', { done, total })}</Text>
          </View>
          <View style={styles.pointsPill}>
            <Ionicons name="star" size={14} color="#f59e0b" />
            <Text style={styles.pointsPillText}>{totalPoints} pts</Text>
          </View>
        </View>

        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${Math.max(2, pct)}%` }]} />
        </View>
        <Text style={styles.progressLabel}>{t('journey.percentDone', { pct })}</Text>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.mapContainer}
        >
          <JourneyMapSvg
            milestones={svgMilestones}
            onMilestoneTap={(milestone) => {
              if (milestone.key === 'adding-members' || milestone.key === 'add-team-members') {
                router.push('/invite-members-choice');
                return;
              }
              if (milestone.key === 'exchange-points' || milestone.key === 'first-challenge') {
                router.push('/exchange-points');
              }
            }}
          />
        </ScrollView>

        <Pressable
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}
          onPress={() => router.replace('/(tabs)')}
        >
          <Text style={styles.ctaText}>{t('common.continue')}</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F0F6FF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: typography.sizes.md, fontWeight: typography.weights.bold, color: colors.ink },

  body: { flex: 1, paddingHorizontal: spacing.lg },

  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 2 },

  pointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#f59e0b1a',
    borderWidth: 1,
    borderColor: '#f59e0b44',
  },
  pointsPillText: { fontSize: 14, fontWeight: '700', color: '#f59e0b' },

  progressBg: { height: 6, borderRadius: 3, backgroundColor: '#DBEAFE', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: '#1E40AF' },
  progressLabel: { color: '#64748b', fontSize: 12, marginTop: 6, marginBottom: spacing.md, alignSelf: 'flex-end' },

  mapContainer: { alignItems: 'center', paddingBottom: spacing.lg },

  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    backgroundColor: '#1E40AF',
    shadowColor: '#1E40AF',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
});
