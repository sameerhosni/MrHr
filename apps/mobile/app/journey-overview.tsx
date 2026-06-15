import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useRef } from 'react';
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';
import { api } from '../lib/api';
import { canonicalizeJourney, useApp, type JourneyResponse, type Milestone } from '../context/AppContext';
import { WindingJourneyMap } from '../components/WindingJourneyMap';

const ACCENT = '#1e40af';
const ACCENT_LIGHT = '#dbeafe';
const DONE_COLOR = '#22c55e';
const DONE_LIGHT = '#dcfce7';
const NODE_SIZE = 64;

function TrailDots({ isDone, toRight }: { isDone: boolean; toRight: boolean }) {
  const { width } = useWindowDimensions();
  const trackWidth = width - 48;
  const dotCount = 9;
  const dotColor = isDone ? DONE_COLOR : '#cbd5e1';

  return (
    <View style={{ height: 52, position: 'relative', marginHorizontal: 24 }}>
      {Array.from({ length: dotCount }).map((_, i) => {
        const t = i / (dotCount - 1);
        const x = toRight ? t * trackWidth : (1 - t) * trackWidth;
        const y = t * 44;
        const size = i === 0 || i === dotCount - 1 ? 10 : 7;
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: x - size / 2,
              top: y - size / 2 + 4,
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: dotColor,
              opacity: isDone ? 1 : 0.5 + (1 - t) * 0.3,
            }}
          />
        );
      })}
    </View>
  );
}

export default function JourneyOverviewScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { setHasViewedJourneyOverview } = useApp();
  const { data, isLoading } = useQuery({
    queryKey: ['journey', 'overview'],
    queryFn: () => api<JourneyResponse>('/api/journey/me'),
  });
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const milestones = data ? canonicalizeJourney(data).milestones : [];
  const completed = milestones.filter(s => s.completed).length;
  const total = milestones.length;
  const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const journeyTitle = data?.track === 'admin' ? t('journey.adminTitle') : t('journey.title');

  const handleStartFirstCheckIn = async () => {
    await setHasViewedJourneyOverview(true);
    router.push({ pathname: '/checkin', params: { firstCheckin: '1' } });
  };

  const s = styles(colors, insets);

  const cardWidth = (width - 48 - NODE_SIZE - 14) * 0.9;

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <View style={s.headerLeft}>
          <MaterialCommunityIcons name="map-marker-path" size={28} color={ACCENT} />
          <View>
            <Text style={s.headerTitle}>{journeyTitle}</Text>
            <Text style={s.headerSub}>
              {isLoading && total === 0 ? t('journey.loadingMilestones') : t('journey.headerSub', { done: completed, total })}
            </Text>
          </View>
        </View>
      </View>

      {/* Progress bar */}
      <View style={s.progressBarWrap}>
        <View style={s.progressBar}>
          <View style={[s.progressFill, { width: `${progressPct}%` as any }]} />
        </View>
        <Text style={s.progressPct}>{t('journey.percentDone', { pct: progressPct })}</Text>
      </View>

      {/* Use the same journey map that is shown on Home after sign-in. */}
      <View style={s.mapFrame}>
        {milestones.length > 0 ? (
          <WindingJourneyMap
            milestones={milestones}
            bottomPadding={32}
            onMilestoneTap={(milestone) => {
              if (milestone.id === 'adding-members' || milestone.id === 'add-team-members') {
                router.push('/invite-members-choice');
                return;
              }
              if (milestone.id === 'exchange-points' || milestone.id === 'first-challenge') {
                router.push('/exchange-points');
                return;
              }
              if (milestone.id === 'check-in' && milestone.status === 'active') {
                void handleStartFirstCheckIn();
              }
            }}
          />
        ) : !isLoading ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>{t('journey.empty')}</Text>
          </View>
        ) : null}
      </View>

      {/* Footer CTA */}
      <View style={s.footer}>
        <Animated.View style={{ transform: [{ scale: scaleAnim }], width: '100%' }}>
          <TouchableOpacity style={s.startBtn} onPress={handleStartFirstCheckIn} activeOpacity={0.85}>
            <MaterialCommunityIcons name="fingerprint" size={22} color="#fff" />
            <Text style={s.startBtnText}>{t('journey.startFirstCheckIn')}</Text>
            <Feather name="arrow-right" size={20} color="#fff" />
          </TouchableOpacity>
        </Animated.View>
        <TouchableOpacity
          style={s.footerLink}
          onPress={() => router.replace('/(tabs)')}
          activeOpacity={0.75}
        >
          <Text style={s.footerNote}>{t('journey.mapFooter')}</Text>
        </TouchableOpacity>
      </View>

    </View>
  );
}

function iconForMilestone(milestone: Milestone) {
  if (milestone.id === 'check-in') return 'map-marker-check';
  if (milestone.id === 'location-access') return 'map-marker';
  if (milestone.id === 'beacon-device') return 'access-point';
  if (milestone.id === 'adding-members') return 'account-multiple-plus';
  if (milestone.id === 'exchange-points') return 'gift-outline';
  if (milestone.id === 'first-team-report') return 'chart-box-outline';
  if (milestone.id === 'weekly-digest-setup') return 'email-newsletter';
  return milestone.icon || 'star-circle';
}

function milestoneI18nKey(id: string) {
  const map: Record<string, string> = {
    'account-created': 'account_created',
    login: 'login',
    biometrics: 'biometrics',
    'location-access': 'location_access',
    'check-in': 'check_in',
    'check-out': 'check_out',
    dashboard: 'dashboard',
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
    'five-day-streak': 'five_day_streak',
    'biometric-pro': 'biometric_pro',
    'team-player': 'team_player',
    'points-master': 'points_master',
  };
  return map[id] ?? id.replace(/-/g, '_');
}

function translatedMilestoneTitle(milestone: Milestone, t: (key: string, options?: any) => string) {
  const key = milestoneI18nKey(milestone.id);
  return t(`journey.milestones.${key}`, { defaultValue: milestone.title });
}

function translatedMilestoneDesc(milestone: Milestone, t: (key: string, options?: any) => string) {
  const key = milestoneI18nKey(milestone.id);
  return t(`journey.descriptions.${key}`, { defaultValue: milestone.description });
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: '#f0f6ff',
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top + 16, 64) : insets.top + 16,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      marginBottom: 16,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    headerTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: '#0f172a',
    },
    headerSub: {
      fontSize: 13,
      color: '#64748b',
    },
    progressBarWrap: {
      paddingHorizontal: 20,
      gap: 6,
      marginBottom: 8,
    },
    progressBar: {
      height: 6,
      backgroundColor: '#dbeafe',
      borderRadius: 3,
      overflow: 'hidden',
    },
    progressFill: {
      height: 6,
      backgroundColor: ACCENT,
      borderRadius: 3,
    },
    progressPct: {
      fontSize: 12,
      color: '#64748b',
      fontWeight: '600',
      textAlign: 'right',
    },
    mapFrame: {
      flex: 1,
      overflow: 'hidden',
    },
    mapContainer: {
      paddingHorizontal: 24,
      paddingTop: 8,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: '#64748b',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginBottom: 20,
    },
    nodeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
    nodeRowLeft: {
      justifyContent: 'flex-start',
    },
    nodeRowRight: {
      justifyContent: 'flex-end',
    },
    nodeBubble: {
      width: NODE_SIZE,
      height: NODE_SIZE,
      borderRadius: NODE_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    checkBadge: {
      position: 'absolute',
      top: -2,
      right: -2,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: DONE_COLOR,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: '#f0f6ff',
    },
    nextBadge: {
      position: 'absolute',
      bottom: -6,
      backgroundColor: ACCENT,
      borderRadius: 6,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderWidth: 1.5,
      borderColor: '#f0f6ff',
    },
    nextBadgeText: {
      fontSize: 8,
      fontWeight: '900',
      color: '#fff',
      letterSpacing: 0.5,
    },
    infoCard: {
      backgroundColor: '#ffffff',
      borderRadius: 14,
      padding: 12,
      gap: 4,
      shadowColor: '#1e40af',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
      borderWidth: 1,
      borderColor: '#e2e8f0',
    },
    infoCardDone: {
      borderColor: DONE_COLOR + '40',
      backgroundColor: '#f0fdf4',
    },
    infoCardNext: {
      borderColor: ACCENT + '50',
      backgroundColor: '#eff6ff',
      shadowOpacity: 0.12,
    },
    stepTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    stepTitle: {
      fontSize: 13,
      fontWeight: '700',
      flex: 1,
    },
    pointsPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    pointsPillText: {
      fontSize: 11,
      fontWeight: '700',
    },
    stepDesc: {
      fontSize: 12,
      color: '#64748b',
      lineHeight: 17,
    },
    footer: {
      padding: 20,
      paddingBottom: Math.max(insets.bottom + 16, 32),
      gap: 10,
      backgroundColor: '#ffffff',
      borderTopWidth: 1,
      borderTopColor: '#e2e8f0',
    },
    startBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: ACCENT,
      borderRadius: 16,
      paddingVertical: 18,
    },
    startBtnText: {
      color: '#fff',
      fontSize: 17,
      fontWeight: '800',
      flex: 1,
      textAlign: 'center',
    },
    footerNote: {
      fontSize: 12,
      color: '#64748b',
      textAlign: 'center',
      textDecorationLine: 'underline',
    },
    footerLink: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 8 },
    emptyCard: {
      marginHorizontal: 24,
      backgroundColor: '#fff',
      borderRadius: 16,
      padding: 20,
      borderWidth: 1,
      borderColor: '#dbeafe',
    },
    emptyText: {
      color: '#64748b',
      fontSize: 14,
      textAlign: 'center',
      fontWeight: '600',
    },
  });
