import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useColors } from '../hooks/useColors';
import { useTranslation } from 'react-i18next';

type Active = {
  attendance: {
    _id: string;
    checkInAt: string;
    estimatedPoints?: number;
    shift?: { name?: string; key?: string };
    location?: { label?: string };
  } | null;
};

export default function ActiveShiftScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const user = useAuth((s) => s.user);
  const { data, isLoading } = useQuery({ queryKey: ['active'], queryFn: () => api<Active>('/api/attendance/active') });
  const [elapsedMin, setElapsedMin] = useState(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const attendance = data?.attendance ?? null;

  useEffect(() => {
    if (!attendance) return;
    const startMs = new Date(attendance.checkInAt).getTime();
    const update = () => {
      const diff = Math.floor((Date.now() - startMs) / 1000 / 60);
      setElapsedMin(Math.max(diff, 0));
    };
    update();
    const iv = setInterval(update, 30_000);

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ]),
    );
    pulse.start();

    return () => {
      clearInterval(iv);
      pulse.stop();
    };
  }, [attendance, pulseAnim]);

  const s = styles(colors, insets);
  const shiftName = useMemo(() => {
    if (!attendance) return t('shift.unassignedCheckIn');
    return attendance.shift?.name || titleCase(attendance.shift?.key) || t('shift.unassignedCheckIn');
  }, [attendance, t]);
  const pointsEarned = attendance?.estimatedPoints ?? Math.max(Math.round((elapsedMin / 60) * 20), 0);
  const startTime = attendance ? new Date(attendance.checkInAt) : null;
  const locationName = attendance?.location?.label ?? t('locationConfirm.mainOffice');

  if (!attendance) {
    return (
      <View style={s.root}>
        <View style={s.emptyState}>
          <MaterialCommunityIcons name="clock-outline" size={42} color={colors.mutedForeground} />
          <Text style={s.emptyTitle}>{isLoading ? t('shift.loadingActive') : t('shift.noActiveTitle')}</Text>
          {!isLoading && (
            <Button title={t('home.checkIn')} onPress={() => router.replace('/checkin')} />
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={s.root}>
      <View style={s.header}>
        <Animated.View style={[s.activeBadge, { transform: [{ scale: pulseAnim }] }]}>
          <View style={s.activeDot} />
          <Text style={s.activeText}>{t('home.activeShift')}</Text>
        </Animated.View>
        <Text style={s.shiftName}>{shiftName}</Text>
      </View>

      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={s.timerCard}>
          <Text style={s.timerLabel}>{t('shift.elapsedLabel')}</Text>
          <Text style={s.timerValue}>{formatDuration(elapsedMin)}</Text>
          <View style={s.timerProgressTrack}>
            <View style={[s.timerProgressFill, { width: `${Math.min((elapsedMin / 480) * 100, 100)}%` as any }]} />
          </View>
          <Text style={s.timerSubtext}>{t('shift.ofEightHourShift')}</Text>
        </View>

        <View style={s.statsRow}>
          <View style={s.statCard}>
            <MaterialCommunityIcons name="star" size={20} color={colors.warning} />
            <Text style={s.statValue}>{pointsEarned}</Text>
            <Text style={s.statLabel}>{t('shift.pointsEarned')}</Text>
          </View>
          <View style={s.statCard}>
            <MaterialCommunityIcons name="clock-check" size={20} color={colors.success} />
            <Text style={s.statValue}>{user?.checkInCount ?? 0}</Text>
            <Text style={s.statLabel}>{t('shift.totalCheckIns')}</Text>
          </View>
          <View style={s.statCard}>
            <MaterialCommunityIcons name="trophy" size={20} color={colors.primary} />
            <Text style={s.statValue}>{user?.totalPoints ?? 0}</Text>
            <Text style={s.statLabel}>{t('shift.summary.totalPoints')}</Text>
          </View>
        </View>

        <View style={s.infoCard}>
          <Text style={s.infoCardTitle}>{t('shift.detailsTitle')}</Text>
          <View style={s.infoRow}>
            <Feather name="clock" size={16} color={colors.mutedForeground} />
            <Text style={s.infoLabel}>{t('shift.startTime')}</Text>
            <Text style={s.infoValue}>{startTime ? formatClock(startTime) : '--'}</Text>
          </View>
          <View style={s.divider} />
          <View style={s.infoRow}>
            <Feather name="map-pin" size={16} color={colors.mutedForeground} />
            <Text style={s.infoLabel}>{t('shift.locationLabel')}</Text>
            <Text style={s.infoValue} numberOfLines={1}>{locationName}</Text>
          </View>
          <View style={s.divider} />
          <View style={s.infoRow}>
            <MaterialCommunityIcons name="fingerprint" size={16} color={colors.mutedForeground} />
            <Text style={s.infoLabel}>{t('shift.verifiedBy')}</Text>
            <Text style={s.infoValue}>{t('shift.summary.verificationFingerprint')}</Text>
          </View>
        </View>

        <View style={s.reminderCard}>
          <MaterialCommunityIcons name="bell-outline" size={20} color={colors.primary} />
          <Text style={s.reminderText}>{t('shift.checkoutReminder')}</Text>
        </View>
      </ScrollView>

      <View style={s.footer}>
        <TouchableOpacity
          style={s.checkOutBtn}
          onPress={() => router.push({ pathname: '/checkout', params: { id: attendance._id } })}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="logout" size={22} color="#fff" />
          <Text style={s.checkOutText}>{t('shift.checkOut')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.homeBtn} onPress={() => router.replace('/(tabs)')}>
          <Feather name="home" size={18} color={colors.foreground} />
          <Text style={s.homeBtnText}>{t('shift.summary.goHome')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatClock(date: Date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function titleCase(value?: string) {
  if (!value) return null;
  return value
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      paddingHorizontal: 24,
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top + 16, 64) : insets.top + 24,
      paddingBottom: 8,
      gap: 8,
    },
    activeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      alignSelf: 'flex-start',
      backgroundColor: colors.success + '15',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    activeDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.success,
    },
    activeText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.success,
    },
    shiftName: {
      fontSize: 28,
      fontWeight: '900',
      color: colors.foreground,
    },
    scrollContent: {
      padding: 24,
      gap: 16,
    },
    timerCard: {
      backgroundColor: colors.primary,
      borderRadius: 24,
      padding: 28,
      alignItems: 'center',
      gap: 8,
    },
    timerLabel: {
      fontSize: 13,
      color: 'rgba(255,255,255,0.7)',
      fontWeight: '600',
    },
    timerValue: {
      fontSize: 52,
      fontWeight: '900',
      color: '#fff',
      letterSpacing: 0,
    },
    timerProgressTrack: {
      width: '100%',
      height: 6,
      backgroundColor: 'rgba(255,255,255,0.2)',
      borderRadius: 3,
      overflow: 'hidden',
    },
    timerProgressFill: {
      height: 6,
      backgroundColor: '#fff',
      borderRadius: 3,
    },
    timerSubtext: {
      fontSize: 12,
      color: 'rgba(255,255,255,0.6)',
    },
    statsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    statCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 18,
      padding: 16,
      alignItems: 'center',
      gap: 6,
    },
    statValue: {
      fontSize: 22,
      fontWeight: '900',
      color: colors.foreground,
    },
    statLabel: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontWeight: '500',
      textAlign: 'center',
    },
    infoCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 20,
      gap: 14,
    },
    infoCardTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.foreground,
      marginBottom: 4,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    infoLabel: {
      flex: 1,
      fontSize: 14,
      color: colors.mutedForeground,
    },
    infoValue: {
      maxWidth: '45%',
      fontSize: 14,
      fontWeight: '600',
      color: colors.foreground,
      textAlign: 'right',
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
    reminderCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.primary + '10',
      borderRadius: 16,
      padding: 14,
    },
    reminderText: {
      flex: 1,
      fontSize: 13,
      color: colors.primary,
      fontWeight: '500',
      lineHeight: 18,
    },
    footer: {
      padding: 24,
      paddingBottom: Math.max(insets.bottom + 16, 32),
      gap: 12,
    },
    checkOutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: colors.destructive,
      borderRadius: 18,
      paddingVertical: 18,
    },
    checkOutText: {
      color: '#fff',
      fontSize: 17,
      fontWeight: '800',
    },
    homeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.card,
      borderRadius: 14,
      paddingVertical: 12,
    },
    homeBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.foreground,
    },
    emptyState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      gap: 16,
    },
    emptyTitle: {
      color: colors.foreground,
      fontSize: 18,
      fontWeight: '700',
      textAlign: 'center',
    },
  });
