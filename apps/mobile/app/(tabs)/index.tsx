import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { router, useGlobalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useColors } from '../../hooks/useColors';
import { STREAK_BADGE_THRESHOLDS, useApp } from '../../context/AppContext';
import { WindingJourneyMap } from '../../components/WindingJourneyMap';
import { MilestoneFeedbackModal } from '../../components/MilestoneFeedbackModal';
import { DeviceModeChoiceModal } from '../../components/DeviceModeChoiceModal';
import { useStreakBus } from '../../lib/streakBus';
import { api } from '../../lib/api';
import { useCompanySocket } from '../../lib/realtime';

const ACCENT = '#1e40af';
const DATE_PICKER_CLOSE_COOLDOWN_MS = 500;
const JOURNEY_MAP_EXPANDED_HEIGHT = 460;

function routeParamEquals(value: string | string[] | undefined, expected: string) {
  return Array.isArray(value) ? value.includes(expected) : value === expected;
}

const TOOLS = [
  { id: 'leave', labelKey: 'selfService.leave', icon: 'calendar-clock', color: '#6366f1', bg: '#6366f115' },
  { id: 'swap', labelKey: 'selfService.swap', icon: 'swap-horizontal', color: '#0ea5e9', bg: '#0ea5e915' },
  { id: 'absence', labelKey: 'selfService.absence', icon: 'account-off-outline', color: '#f59e0b', bg: '#f59e0b15' },
  { id: 'early-release', labelKey: 'selfService.earlyRelease', icon: 'timer-off-outline', color: '#10b981', bg: '#10b98115' },
  { id: 'contact', labelKey: 'selfService.contact', icon: 'message-text-outline', color: '#ec4899', bg: '#ec489915' },
] as const;

type ToolId = typeof TOOLS[number]['id'];

const TOOL_CONFIG: Record<
  ToolId,
  {
    titleKey: string;
    icon: string;
    iconColor: string;
    bg: string;
    bodyKey: string;
    submitLabelKey: string;
    successMsgKey: string;
    fields: Array<{ type: 'select' | 'date' | 'time' | 'text' | 'textarea'; labelKey: string; key: string; options?: Array<{ labelKey: string; value: string }> }>;
  }
> = {
  leave: {
    titleKey: 'toolModal.leave.title',
    icon: 'calendar-clock',
    iconColor: '#6366f1',
    bg: '#6366f115',
    bodyKey: 'toolModal.leave.body',
    submitLabelKey: 'toolModal.leave.submit',
    successMsgKey: 'toolModal.leave.success',
    fields: [
      { type: 'select', labelKey: 'toolModal.fields.leaveType', key: 'leaveType', options: ['sickLeave', 'vacation', 'personal', 'other'].map((id) => ({ labelKey: `toolModal.options.${id}`, value: id })) },
      { type: 'date', labelKey: 'selfService.startDate', key: 'startDate' },
      { type: 'date', labelKey: 'selfService.endDate', key: 'endDate' },
      { type: 'textarea', labelKey: 'selfService.reason', key: 'reason' },
    ],
  },
  swap: {
    titleKey: 'toolModal.swap.title',
    icon: 'swap-horizontal',
    iconColor: '#0ea5e9',
    bg: '#0ea5e915',
    bodyKey: 'toolModal.swap.body',
    submitLabelKey: 'toolModal.swap.submit',
    successMsgKey: 'toolModal.swap.success',
    fields: [
      { type: 'date', labelKey: 'toolModal.fields.dateToSwap', key: 'swapDate' },
      { type: 'text', labelKey: 'toolModal.fields.colleagueName', key: 'colleague' },
      { type: 'textarea', labelKey: 'selfService.reason', key: 'reason' },
    ],
  },
  absence: {
    titleKey: 'toolModal.absence.title',
    icon: 'account-off-outline',
    iconColor: '#f59e0b',
    bg: '#f59e0b15',
    bodyKey: 'toolModal.absence.body',
    submitLabelKey: 'toolModal.absence.submit',
    successMsgKey: 'toolModal.absence.success',
    fields: [
      { type: 'date', labelKey: 'selfService.date', key: 'absenceDate' },
      { type: 'select', labelKey: 'toolModal.fields.absenceType', key: 'absenceType', options: ['sick', 'personal', 'emergency', 'other'].map((id) => ({ labelKey: `toolModal.options.${id}`, value: id })) },
      { type: 'textarea', labelKey: 'selfService.reason', key: 'reason' },
    ],
  },
  'early-release': {
    titleKey: 'toolModal.earlyRelease.title',
    icon: 'timer-off-outline',
    iconColor: '#10b981',
    bg: '#10b98115',
    bodyKey: 'toolModal.earlyRelease.body',
    submitLabelKey: 'toolModal.earlyRelease.submit',
    successMsgKey: 'toolModal.earlyRelease.success',
    fields: [
      { type: 'time', labelKey: 'toolModal.fields.releaseTime', key: 'releaseTime' },
      { type: 'textarea', labelKey: 'selfService.reason', key: 'reason' },
    ],
  },
  contact: {
    titleKey: 'toolModal.contact.title',
    icon: 'message-text-outline',
    iconColor: '#ec4899',
    bg: '#ec489915',
    bodyKey: 'toolModal.contact.body',
    submitLabelKey: 'toolModal.contact.submit',
    successMsgKey: 'toolModal.contact.success',
    fields: [
      { type: 'text', labelKey: 'toolModal.fields.subject', key: 'subject' },
      { type: 'textarea', labelKey: 'selfService.message', key: 'message' },
    ],
  },
};

export default function Home() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const params = useGlobalSearchParams<{ startCheckin?: string | string[] }>();
  const queryClient = useQueryClient();
  const showStreakShare = useStreakBus((state) => state.push);
  const {
    user,
    homeState,
    currentShift,
    lastSession,
    showSessionSummary,
    dismissSessionSummary,
    pendingFeedbackMilestone,
    dismissFeedback,
    setDeviceMode,
    simulateNextStreakDay,
    milestones,
    refreshMilestones,
    refreshActiveShift,
    completedMilestones: completedMilestonesMap,
  } = useApp();

  const autoCheckInHandledRef = useRef(false);
  const [deviceModeOpen, setDeviceModeOpen] = useState(false);
  const [homeScrollEnabled, setHomeScrollEnabled] = useState(true);
  const [journeyMapExpanded, setJourneyMapExpanded] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [toolFormData, setToolFormData] = useState<Record<string, string>>({});
  const [toolSubmitted, setToolSubmitted] = useState(false);
  const [toolSubmitting, setToolSubmitting] = useState(false);
  const [toolError, setToolError] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerKey, setDatePickerKey] = useState('');
  const [pickerDate, setPickerDate] = useState(new Date());
  const [datePickerPressBlocked, setDatePickerPressBlocked] = useState(false);
  const closingDatePickerRef = useRef(false);
  const datePickerCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [preCheckInInfoVisible, setPreCheckInInfoVisible] = useState(false);
  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: () => api<{ count: number }>('/api/notifications/unread-count'),
    refetchOnWindowFocus: true,
  });
  const unreadCount = unreadData?.count ?? 0;

  useCompanySocket({
    'notification:new': () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  useEffect(() => {
    return () => {
      if (datePickerCloseTimerRef.current) {
        clearTimeout(datePickerCloseTimerRef.current);
      }
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshActiveShift();
      void refreshMilestones();
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    }, [queryClient, refreshActiveShift, refreshMilestones]),
  );

  const handleCheckOutPress = () => {
    if (checkingOut) return;
    setCheckingOut(true);
    const attendanceId = currentShift?.attendanceId;
    router.push(attendanceId ? { pathname: '/checkout', params: { id: attendanceId } } : '/checkout');
    setTimeout(() => setCheckingOut(false), 350);
  };

  const formatDuration = (minutes?: number | null) => {
    if (minutes == null) return '--';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours <= 0) return `${mins}m`;
    return `${hours}h ${mins}m`;
  };

  const formatTime = (iso?: string | null) => {
    if (!iso) return '--';
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const handleToolPress = (id: ToolId) => {
    setToolFormData({});
    setToolSubmitted(false);
    setToolError('');
    setActiveTool(id);
  };

  const buildRequest = async (tool: ToolId) => {
    const reason = (toolFormData.reason ?? toolFormData.message ?? '').trim();
    if (tool === 'leave') {
      const leaveTypeMap: Record<string, 'annual' | 'sick' | 'casual' | 'unpaid'> = {
        sickLeave: 'sick',
        vacation: 'annual',
        personal: 'casual',
        other: 'unpaid',
      };
      return {
        path: '/api/requests/leave',
        body: {
          type: leaveTypeMap[toolFormData.leaveType ?? ''] ?? 'unpaid',
          startDate: toolFormData.startDate,
          endDate: toolFormData.endDate,
          reason,
        },
      };
    }
    if (tool === 'swap') {
      return {
        path: '/api/requests/swap',
        body: {
          attendanceDate: toolFormData.swapDate,
          swapWithUserId: (toolFormData.colleague ?? '').trim(),
          reason,
        },
      };
    }
    if (tool === 'absence') {
      return {
        path: '/api/requests/absence',
        body: {
          date: toolFormData.absenceDate,
          reason,
        },
      };
    }
    if (tool === 'early-release') {
      const active = await api<{ attendance: any }>('/api/attendance/active');
      const attendanceId = active.attendance?._id;
      if (!attendanceId) throw new Error(t('shift.noActiveShiftFound'));
      return {
        path: '/api/requests/early-release',
        body: {
          attendanceId,
          requestedReleaseTime: toolFormData.releaseTime,
          reason,
        },
      };
    }
    return {
      path: '/api/requests/contact',
      body: {
        subject: (toolFormData.subject ?? '').trim(),
        message: (toolFormData.message ?? '').trim(),
      },
    };
  };

  const handleToolSubmit = async () => {
    if (!activeTool || !isFormValid() || toolSubmitting) return;
    setToolSubmitting(true);
    setToolError('');
    try {
      const request = await buildRequest(activeTool);
      await api(request.path, {
        method: 'POST',
        body: JSON.stringify(request.body),
      });
      setToolSubmitted(true);
    } catch (error: any) {
      setToolError(error?.message ?? 'Failed to submit request');
    } finally {
      setToolSubmitting(false);
    }
  };

  const handleFieldChange = (key: string, value: string) => {
    setToolFormData(prev => ({ ...prev, [key]: value }));
  };

  const formatPickerValue = (key: string, date: Date) =>
    key.includes('Time')
      ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });

  const parsePickerValue = (key: string, value?: string) => {
    if (!value) return new Date();

    if (key.includes('Time')) {
      const match = /^(\d{1,2}):(\d{2})\s?(AM|PM)?$/i.exec(value.trim());
      if (match) {
        const parsed = new Date();
        let hours = Number(match[1]);
        const minutes = Number(match[2]);
        const meridiem = match[3]?.toUpperCase();
        if (meridiem === 'PM' && hours < 12) hours += 12;
        if (meridiem === 'AM' && hours === 12) hours = 0;
        parsed.setHours(hours, minutes, 0, 0);
        return parsed;
      }
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  };

  const commitPickerValue = (key = datePickerKey, date = pickerDate) => {
    if (!key) return;
    handleFieldChange(key, formatPickerValue(key, date));
  };

  const handleDateChange = (event: DateTimePickerEvent, date?: Date) => {
    if (closingDatePickerRef.current) return;

    if (event.type === 'set' && date) {
      setPickerDate(date);
      if (Platform.OS !== 'ios') {
        const key = datePickerKey;
        closeDatePicker();
        setTimeout(() => {
          if (key) handleFieldChange(key, formatPickerValue(key, date));
        }, 0);
      }
    } else if (event.type === 'dismissed') {
      closeDatePicker();
    }
  };

  const showDatePickerForKey = (key: string) => {
    if (showDatePicker || closingDatePickerRef.current || datePickerPressBlocked) return;
    setPickerDate(parsePickerValue(key, toolFormData[key]));
    setDatePickerKey(key);
    setShowDatePicker(true);
  };

  const handlePickerDone = () => {
    commitPickerValue();
    closeDatePicker();
  };

  const closeDatePicker = () => {
    closingDatePickerRef.current = true;
    setDatePickerPressBlocked(true);
    if (datePickerCloseTimerRef.current) {
      clearTimeout(datePickerCloseTimerRef.current);
    }
    setShowDatePicker(false);
    setDatePickerKey('');
    datePickerCloseTimerRef.current = setTimeout(() => {
      closingDatePickerRef.current = false;
      setDatePickerPressBlocked(false);
      datePickerCloseTimerRef.current = null;
    }, DATE_PICKER_CLOSE_COOLDOWN_MS);
  };

  const isFormValid = () => {
    if (!activeTool) return false;
    return TOOL_CONFIG[activeTool].fields.every(f => {
      const value = toolFormData[f.key];
      return value && value.trim().length > 0;
    });
  };

  const s = styles(colors, insets);

  const activeToolConfig = activeTool ? TOOL_CONFIG[activeTool] : null;
  const totalPoints = user?.totalPoints ?? 0;
  const balancePoints = user?.balancePoints ?? totalPoints;
  const currentStreak = user?.currentStreak ?? 0;
  const badge = user?.badge ?? 'Starter';
  const nextBadge = STREAK_BADGE_THRESHOLDS.find((threshold) => threshold > currentStreak);
  const showStreakNudge = nextBadge != null && nextBadge - currentStreak === 1;
  const fingerprintReady =
    !!(user as any)?.hasBiometric ||
    !!user?.biometrics?.includes('fingerprint') ||
    milestones.some((milestone) => milestone.id === 'biometrics' && milestone.completed);
  const locationMilestone = milestones.find((milestone) => milestone.id === 'location-access');
  const locationReady = !locationMilestone || locationMilestone.completed;
  const isAdmin = user?.role === 'admin';
  const companySetupRequired = isAdmin && !!locationMilestone && !locationReady;
  const showSetupWidgets = homeState !== 'after_checkout' || !showSessionSummary;
  const setupActionRequired = showSetupWidgets && (companySetupRequired || !fingerprintReady);

  const handleCheckInPress = () => {
    if (companySetupRequired) {
      router.push('/company-setup');
      return;
    }
    if (!fingerprintReady) {
      router.push('/biometric-setup');
      return;
    }
    setPreCheckInInfoVisible(true);
  };

  const confirmPreCheckIn = () => {
    setPreCheckInInfoVisible(false);
    router.push({ pathname: '/checkin', params: { autostart: '1' } });
  };

  useEffect(() => {
    if (!routeParamEquals(params.startCheckin, '1') || autoCheckInHandledRef.current) return;
    if (homeState !== 'before_checkin' && homeState !== 'after_checkout') return;
    autoCheckInHandledRef.current = true;
    router.setParams({ startCheckin: undefined });
    if (companySetupRequired) {
      router.push('/company-setup');
      return;
    }
    if (!fingerprintReady) {
      router.push('/biometric-setup');
      return;
    }
    setPreCheckInInfoVisible(true);
  }, [companySetupRequired, fingerprintReady, homeState, params.startCheckin]);

  return (
    <View style={s.root}>
      <LinearGradient
        colors={['#1e40af', '#2563eb', '#3b82f6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.gradientHeader}
      >
        <View style={s.headerRow}>
          <View>
            <Text style={s.headerTitle}>{t('home.title')}</Text>
            <Text style={s.headerSub}>
              {user?.name?.split(' ')[0] ?? t('home.role.employee')} · {t(`home.role.${user?.role ?? 'employee'}`)}
            </Text>
          </View>
          <View style={s.headerActions}>
            <TouchableOpacity
              testID="home-notifications-button"
              style={s.bellButton}
              onPress={() => router.push('/notifications')}
              activeOpacity={0.82}
            >
              <MaterialCommunityIcons name="bell-outline" size={22} color="#fff" />
              {unreadCount > 0 && (
                <View style={s.unreadBadge}>
                  <Text style={s.unreadBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.statsRow}>
          <View style={s.statCard}>
            <MaterialCommunityIcons name="lightning-bolt" size={18} color="#fde047" />
            <Text style={s.statValue}>{balancePoints.toLocaleString()}</Text>
            <Text style={s.statLabel}>{t('gamification.balance')}</Text>
          </View>
          <View style={s.statDivider} />
          <TouchableOpacity
            testID="home-streak-chip"
            style={s.statCard}
            onPress={() => showStreakShare({ streak: currentStreak, userName: user?.name ?? 'Employee' })}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="fire" size={18} color="#fb923c" />
            <Text style={s.statValue}>{currentStreak}d</Text>
            <Text style={s.statLabel}>{t('gamification.streak')}</Text>
          </TouchableOpacity>
          <View style={s.statDivider} />
          <View style={s.statCard}>
            <MaterialCommunityIcons name="medal" size={18} color="#fbbf24" />
            <Text style={s.statValue}>{badge}</Text>
            <Text style={s.statLabel}>{t('gamification.badge')}</Text>
          </View>
        </View>
        {showStreakNudge && (
          <View style={s.streakNudge} testID="streak-nudge">
            <Text style={s.streakNudgeText}>{t('home.oneMoreDayBadge')}</Text>
          </View>
        )}
      </LinearGradient>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        nestedScrollEnabled
        scrollEnabled={homeScrollEnabled}
        showsVerticalScrollIndicator={false}
      >
        {/* Self-Service Tools */}
        <Text style={s.sectionTitle}>{homeState === 'after_checkout' && showSessionSummary ? t('home.shiftComplete') : t('home.selfService')}</Text>
        {homeState === 'after_checkout' && showSessionSummary ? (
          <View style={s.summaryPanel}>
            <View style={s.summaryPanelHeader}>
              <View style={s.summaryCheckIcon}>
                <Feather name="check" size={18} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.summaryPanelTitle}>{t('home.shiftComplete')}</Text>
                <Text style={s.summaryPanelSub}>{t('home.shiftCompleteSub', { shift: lastSession?.shiftName ?? t('home.completedShift') })}</Text>
              </View>
              <TouchableOpacity onPress={dismissSessionSummary} hitSlop={8} style={s.dismissSummaryBtn}>
                <Feather name="x" size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <View style={s.summaryCardsGrid}>
              <View style={[s.summaryCard, { borderColor: '#0ea5e930' }]}>
                <MaterialCommunityIcons name="login" size={18} color="#0ea5e9" />
                <Text style={[s.summaryCardValue, { color: '#0ea5e9' }]}>{formatTime(lastSession?.checkInTime)}</Text>
                <Text style={s.summaryCardLabel}>{t('shift.summary.checkInTime')}</Text>
              </View>
              <View style={[s.summaryCard, { borderColor: '#ef444430' }]}>
                <MaterialCommunityIcons name="logout" size={18} color="#ef4444" />
                <Text style={[s.summaryCardValue, { color: '#ef4444' }]}>{formatTime(lastSession?.checkOutTime)}</Text>
                <Text style={s.summaryCardLabel}>{t('shift.summary.checkOutTime')}</Text>
              </View>
              <View style={[s.summaryCard, { borderColor: '#6366f130' }]}>
                <MaterialCommunityIcons name="clock-outline" size={18} color="#6366f1" />
                <Text style={[s.summaryCardValue, { color: '#6366f1' }]}>{formatDuration(lastSession?.duration)}</Text>
                <Text style={s.summaryCardLabel}>{t('shift.summary.durationCard')}</Text>
              </View>
              <View style={[s.summaryCard, { borderColor: '#f59e0b30' }]}>
                <MaterialCommunityIcons name="trophy" size={18} color="#f59e0b" />
                <Text style={[s.summaryCardValue, { color: '#f59e0b' }]}>+{lastSession?.pointsEarned ?? 0}</Text>
                <Text style={s.summaryCardLabel}>{t('shift.pointsEarned')}</Text>
              </View>
            </View>

            <View style={s.shiftSummaryRow}>
              <View style={s.shiftTypePill}>
                <MaterialCommunityIcons name="briefcase-clock-outline" size={13} color={ACCENT} />
                <Text style={s.shiftTypePillText}>{lastSession?.shiftName ?? t('home.completedShift')}</Text>
              </View>
              <View style={s.readyDot} />
            </View>

          </View>
        ) : (
          <View style={s.selfServiceStack}>
            {showSetupWidgets && companySetupRequired && (
              <SetupCard
                colors={colors}
                stepLabel={t('homeSetup.companyStep')}
                title={t('homeSetup.companyTitle')}
                body={t('homeSetup.companyBody')}
                icon="map-marker-check"
                buttonText={t('homeSetup.companyButton')}
                accent="#0ea5e9"
                onPress={() => router.push('/company-setup')}
              />
            )}
            {showSetupWidgets && !companySetupRequired && !fingerprintReady && (
              <SetupCard
                colors={colors}
                stepLabel={t('homeSetup.fingerprintStep')}
                title={t('homeSetup.fingerprintTitle')}
                body={t('homeSetup.fingerprintBody')}
                icon="fingerprint"
                buttonText={t('homeSetup.fingerprintButton')}
                accent="#6366f1"
                onPress={() => router.push('/biometric-setup')}
              />
            )}
            {!setupActionRequired && (
              <View style={s.toolsGrid}>
                {TOOLS.map(tool => (
                  <TouchableOpacity
                    key={tool.id}
                    style={s.toolCard}
                    onPress={() => handleToolPress(tool.id)}
                    activeOpacity={0.8}
                  >
                    <View style={[s.toolIconBg, { backgroundColor: tool.bg }]}>
                      <MaterialCommunityIcons name={tool.icon as any} size={22} color={tool.color} />
                    </View>
                    <Text style={s.toolCardLabel}>{t(tool.labelKey)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Journey Map Section */}
        <View style={s.mapSection}>
          <View style={s.mapHeader}>
            <View>
              <Text style={s.mapTitle}>{t('home.journeyTitle')}</Text>
              <Text style={s.mapSub}>{t('home.journeySub')}</Text>
            </View>
            <TouchableOpacity
              style={s.mapToggleBtn}
              onPress={() => setJourneyMapExpanded((value) => !value)}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel={journeyMapExpanded ? t('home.collapseJourneyMap') : t('home.expandJourneyMap')}
            >
              <Feather
                name={journeyMapExpanded ? 'minimize-2' : 'maximize-2'}
                size={17}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>
          {journeyMapExpanded ? (
            <View
              style={[s.journeyMapFrame, { height: JOURNEY_MAP_EXPANDED_HEIGHT }]}
              onTouchStart={() => setHomeScrollEnabled(false)}
              onTouchEnd={() => setHomeScrollEnabled(true)}
              onTouchCancel={() => setHomeScrollEnabled(true)}
            >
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
                  }
                }}
              />
            </View>
          ) : null}
        </View>

      </ScrollView>

      {/* Sticky Bottom Bar */}
      <View style={s.bottomBar}>
        {homeState === 'before_checkin' && (
          <TouchableOpacity
            style={[s.checkInBtn, companySetupRequired && s.companySetupBtn, !companySetupRequired && !fingerprintReady && s.fingerprintSetupBtn]}
            onPress={handleCheckInPress}
            activeOpacity={0.85}
          >
            {companySetupRequired ? (
              <MaterialCommunityIcons name="map-marker-check" size={22} color="#fff" />
            ) : !fingerprintReady ? (
              <MaterialCommunityIcons name="fingerprint" size={22} color="#fff" />
            ) : (
              <Feather name="log-in" size={22} color="#fff" />
            )}
            <Text style={s.checkInBtnText}>
              {companySetupRequired
                ? t('homeSetup.companyButton')
                : !fingerprintReady
                  ? t('homeSetup.registerFingerprint')
                  : t('home.checkIn')}
            </Text>
            <Feather name="arrow-right" size={16} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
        )}
        {homeState === 'active_shift' && (
          <TouchableOpacity
            style={[s.checkOutBtn, checkingOut && s.disabledBtn]}
            onPress={handleCheckOutPress}
            activeOpacity={0.85}
            disabled={checkingOut}
          >
            <Feather name="log-out" size={20} color="#fff" />
            <Text style={s.checkOutBtnText}>{checkingOut ? t('home.checkingOut') : t('shift.checkOut')}</Text>
          </TouchableOpacity>
        )}
        {homeState === 'after_checkout' && (
          <TouchableOpacity
            style={[s.checkInBtn, companySetupRequired && s.companySetupBtn, !companySetupRequired && !fingerprintReady && s.fingerprintSetupBtn]}
            onPress={handleCheckInPress}
            activeOpacity={0.85}
          >
            {companySetupRequired ? (
              <MaterialCommunityIcons name="map-marker-check" size={22} color="#fff" />
            ) : !fingerprintReady ? (
              <MaterialCommunityIcons name="fingerprint" size={22} color="#fff" />
            ) : (
              <Feather name="log-in" size={22} color="#fff" />
            )}
            <Text style={s.checkInBtnText}>
              {companySetupRequired
                ? t('homeSetup.companyButton')
                : !fingerprintReady
                  ? t('homeSetup.registerFingerprint')
                  : t('home.checkIn')}
            </Text>
            <Feather name="arrow-right" size={16} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
        )}
      </View>

      {/* Milestone Feedback Modal */}
      <MilestoneFeedbackModal
        visible={!!pendingFeedbackMilestone}
        milestoneId={pendingFeedbackMilestone}
        onDismiss={dismissFeedback}
      />

      {/* Device Mode Modal */}
      <DeviceModeChoiceModal
        visible={deviceModeOpen}
        onClose={() => setDeviceModeOpen(false)}
        onChoosePersonal={() => { setDeviceMode('personal'); setDeviceModeOpen(false); }}
        onChooseKiosk={() => { setDeviceMode('kiosk'); setDeviceModeOpen(false); }}
      />

      <Modal
        visible={preCheckInInfoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPreCheckInInfoVisible(false)}
      >
        <View style={s.infoModalOverlay}>
          <View style={s.infoModalCard}>
            <View style={s.infoModalIcon}>
              <MaterialCommunityIcons name="fingerprint" size={34} color={colors.primary} />
            </View>
            <Text style={s.infoModalTitle}>{t('checkInFlow.preCheckInTitle')}</Text>
            <Text style={s.infoModalSubtitle}>{t('checkInFlow.preCheckInSubtitle')}</Text>

            <View style={s.modalInstructList}>
              {[
                t('checkInFlow.readyStepDetectBackground'),
                t('checkInFlow.readyStepBiometric'),
              ].map((label, index) => (
                <View key={label} style={s.modalInstructStep}>
                  <View style={s.modalInstructNum}>
                    <Text style={s.modalInstructNumText}>{index + 1}</Text>
                  </View>
                  <Text style={s.modalInstructText}>{label}</Text>
                </View>
              ))}
            </View>

            <View style={s.infoModalActions}>
              <TouchableOpacity
                style={s.infoModalSecondaryBtn}
                onPress={() => setPreCheckInInfoVisible(false)}
                activeOpacity={0.85}
              >
                <Text style={s.infoModalSecondaryText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.infoModalPrimaryBtn}
                onPress={confirmPreCheckIn}
                activeOpacity={0.85}
              >
                <Text style={s.infoModalPrimaryText}>{t('checkInFlow.beginCheckIn')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Tool Modal */}
      <Modal visible={!!activeTool} transparent animationType="slide" onRequestClose={() => setActiveTool(null)}>
        <View style={s.sheetOverlay}>
          <View style={[s.sheetCard, { gap: 14 }]}>
            <View style={s.sheetHandle} />
            {activeToolConfig && !toolSubmitted && (
              <>
                <View style={s.earlyWarnIconRow}>
                  <View style={[s.toolIconBg, { backgroundColor: activeToolConfig.bg, width: 52, height: 52, borderRadius: 26 }]}>
                    <MaterialCommunityIcons name={activeToolConfig.icon as any} size={26} color={activeToolConfig.iconColor} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.earlyWarnTitle}>{t(activeToolConfig.titleKey)}</Text>
                  </View>
                </View>
                <Text style={s.toolBodyText}>{t(activeToolConfig.bodyKey)}</Text>

                {/* Dynamic Form Fields */}
                <ScrollView style={{ maxHeight: 320 }}>
                  {activeToolConfig.fields.map((field) => (
                    <View key={field.key} style={{ marginBottom: 12 }}>
                      <Text style={s.fieldLabel}>{t(field.labelKey)}</Text>
                      {field.type === 'select' && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.selectOptions}>
                          {field.options?.map((option) => (
                            <TouchableOpacity
                              key={option.value}
                              style={[s.selectOption, toolFormData[field.key] === option.value && { backgroundColor: activeToolConfig.iconColor + '20', borderColor: activeToolConfig.iconColor }]}
                              onPress={() => handleFieldChange(field.key, option.value)}
                              activeOpacity={0.8}
                            >
                              <Text style={[s.selectOptionText, toolFormData[field.key] === option.value && { color: activeToolConfig.iconColor }]}>{t(option.labelKey)}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      )}
                      {field.type === 'date' && (
                        <TouchableOpacity
                          style={[s.dateInput, { borderColor: toolFormData[field.key] ? activeToolConfig.iconColor : colors.border }]}
                          onPress={() => showDatePickerForKey(field.key)}
                          disabled={datePickerPressBlocked}
                          activeOpacity={0.8}
                        >
                          <Text style={[s.dateInputText, { color: toolFormData[field.key] ? colors.foreground : colors.mutedForeground }]}>
                            {toolFormData[field.key] || t('toolModal.selectField', { field: t(field.labelKey) })}
                          </Text>
                          <Feather name="calendar" size={18} color={colors.mutedForeground} />
                        </TouchableOpacity>
                      )}
                      {field.type === 'time' && (
                        <TouchableOpacity
                          style={[s.dateInput, { borderColor: toolFormData[field.key] ? activeToolConfig.iconColor : colors.border }]}
                          onPress={() => showDatePickerForKey(field.key)}
                          disabled={datePickerPressBlocked}
                          activeOpacity={0.8}
                        >
                          <Text style={[s.dateInputText, { color: toolFormData[field.key] ? colors.foreground : colors.mutedForeground }]}>
                            {toolFormData[field.key] || t('toolModal.selectField', { field: t(field.labelKey) })}
                          </Text>
                          <Feather name="clock" size={18} color={colors.mutedForeground} />
                        </TouchableOpacity>
                      )}
                      {field.type === 'text' && (
                        <TextInput
                          style={s.textInput}
                          placeholder={t('toolModal.enterField', { field: t(field.labelKey).toLowerCase() })}
                          placeholderTextColor={colors.mutedForeground}
                          value={toolFormData[field.key] || ''}
                          onChangeText={(value) => handleFieldChange(field.key, value)}
                        />
                      )}
                      {field.type === 'textarea' && (
                        <TextInput
                          style={s.textAreaInput}
                          placeholder={t('toolModal.enterField', { field: t(field.labelKey).toLowerCase() })}
                          placeholderTextColor={colors.mutedForeground}
                          multiline
                          numberOfLines={3}
                          value={toolFormData[field.key] || ''}
                          onChangeText={(value) => handleFieldChange(field.key, value)}
                          textAlignVertical="top"
                        />
                      )}
                    </View>
                  ))}
                </ScrollView>

              {/* Android date/time picker - outside ScrollView for better visibility */}
              {showDatePicker && Platform.OS !== 'ios' && (
                <DateTimePicker
                  value={pickerDate}
                  mode={datePickerKey.includes('Time') ? 'time' : 'date'}
                  onChange={handleDateChange}
                  display="default"
                  minimumDate={datePickerKey.includes('Time') ? undefined : new Date()}
                  style={{ width: '100%' }}
                />
              )}

              {showDatePicker && Platform.OS === 'ios' && (
                <View style={s.inlinePickerCard}>
                  <View style={s.pickerHeader}>
                    <TouchableOpacity onPress={closeDatePicker} style={s.pickerHeaderButton}>
                      <Text style={s.pickerCancelText}>{t('common.cancel')}</Text>
                    </TouchableOpacity>
                    <Text style={s.pickerTitle}>{datePickerKey.includes('Time') ? t('selfService.selectTime') : t('selfService.selectDate')}</Text>
                    <TouchableOpacity onPress={handlePickerDone} style={s.pickerHeaderButton}>
                      <Text style={s.pickerDoneText}>{t('common.done')}</Text>
                    </TouchableOpacity>
                  </View>
                  <DateTimePicker
                    value={pickerDate}
                    mode={datePickerKey.includes('Time') ? 'time' : 'date'}
                    onChange={handleDateChange}
                    display="spinner"
                    minimumDate={datePickerKey.includes('Time') ? undefined : new Date()}
                    style={s.iosPicker}
                  />
                </View>
              )}

              {/* Submit and Cancel buttons */}
              {!!toolError && <Text style={s.toolErrorText}>{toolError}</Text>}
              <TouchableOpacity
                style={[s.earlyWarnProceedBtn, { backgroundColor: activeToolConfig.iconColor, opacity: isFormValid() && !toolSubmitting ? 1 : 0.5 }]}
                onPress={handleToolSubmit}
                activeOpacity={0.85}
                disabled={!isFormValid() || toolSubmitting}
              >
                <Text style={s.earlyWarnProceedText}>{toolSubmitting ? t('selfService.submitting') : t(activeToolConfig.submitLabelKey)}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.earlyWarnCancelBtn} onPress={() => setActiveTool(null)} activeOpacity={0.8}>
                <Text style={s.earlyWarnCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              </>
            )}
            {activeToolConfig && toolSubmitted && (
              <>
                <View style={s.toolSuccessIcon}>
                  <Feather name="check-circle" size={42} color="#10b981" />
                </View>
                <Text style={s.toolSuccessTitle}>{t('selfService.requestSent')}</Text>
                <Text style={s.toolSuccessBody}>{t(activeToolConfig.successMsgKey)}</Text>
                <TouchableOpacity style={[s.earlyWarnProceedBtn, { backgroundColor: '#10b981' }]} onPress={() => setActiveTool(null)} activeOpacity={0.85}>
                  <Text style={s.earlyWarnProceedText}>{t('common.done')}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SetupCard({
  colors,
  stepLabel,
  title,
  body,
  icon,
  buttonText,
  accent,
  onPress,
}: {
  colors: ReturnType<typeof useColors>;
  stepLabel: string;
  title: string;
  body: string;
  icon: string;
  buttonText: string;
  accent: string;
  onPress: () => void;
}) {
  return (
    <View style={[setupStyles.card, { borderColor: `${accent}30`, shadowColor: accent }]}>
      <View style={setupStyles.cardTop}>
        <View style={setupStyles.step}>
          <View style={[setupStyles.stepDot, { backgroundColor: accent }]} />
          <Text style={[setupStyles.stepLabel, { color: accent }]}>{stepLabel}</Text>
        </View>
        <Text style={setupStyles.title}>{title}</Text>
        <Text style={[setupStyles.body, { color: colors.mutedForeground }]}>{body}</Text>
      </View>
      <TouchableOpacity style={[setupStyles.button, { backgroundColor: accent }]} onPress={onPress} activeOpacity={0.85}>
        <MaterialCommunityIcons name={icon as any} size={18} color="#fff" />
        <Text style={setupStyles.buttonText}>{buttonText}</Text>
        <Feather name="arrow-right" size={16} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const setupStyles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    gap: 14,
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  cardTop: { gap: 6 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepDot: { width: 8, height: 8, borderRadius: 4 },
  stepLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: { fontSize: 15, fontWeight: '800', color: '#0f172a', lineHeight: 21 },
  body: { fontSize: 12, lineHeight: 18 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 13,
  },
  buttonText: { fontSize: 14, fontWeight: '800', color: '#fff' },
});

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    gradientHeader: {
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top + 12, 64) : insets.top + 12,
      paddingHorizontal: 20,
      paddingBottom: 16,
      gap: 14,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    bellButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.18)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.24)',
      position: 'relative',
    },
    unreadBadge: {
      position: 'absolute',
      top: -4,
      right: -4,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 4,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#ef4444',
      borderWidth: 1,
      borderColor: '#fff',
    },
    unreadBadgeText: {
      color: '#fff',
      fontSize: 10,
      fontWeight: '900',
    },
    headerTitle: {
      fontSize: 22,
      fontWeight: '900',
      color: '#fff',
      letterSpacing: -0.5,
    },
    headerSub: {
      fontSize: 12,
      color: 'rgba(255,255,255,0.75)',
      marginTop: 2,
    },
    statsRow: {
      flexDirection: 'row',
      backgroundColor: 'rgba(255,255,255,0.15)',
      borderRadius: 16,
      padding: 12,
      alignItems: 'center',
    },
    statCard: {
      flex: 1,
      alignItems: 'center',
      gap: 3,
    },
    statValue: {
      fontSize: 15,
      fontWeight: '800',
      color: '#fff',
    },
    statLabel: {
      fontSize: 10,
      color: 'rgba(255,255,255,0.7)',
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    statDivider: {
      width: 1,
      height: 36,
      backgroundColor: 'rgba(255,255,255,0.2)',
    },
    streakNudge: {
      marginTop: 10,
      backgroundColor: 'rgba(253,224,71,0.18)',
      borderColor: 'rgba(253,224,71,0.55)',
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
      alignSelf: 'center',
    },
    streakNudgeText: {
      color: '#fde047',
      fontSize: 12,
      fontWeight: '700',
    },
    infoModalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(15,23,42,0.48)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    infoModalCard: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.card,
      borderRadius: 22,
      padding: 22,
      alignItems: 'center',
      gap: 14,
    },
    infoModalIcon: {
      width: 66,
      height: 66,
      borderRadius: 33,
      backgroundColor: '#dbeafe',
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoModalTitle: {
      color: colors.foreground,
      fontSize: 20,
      fontWeight: '900',
      textAlign: 'center',
    },
    infoModalSubtitle: {
      color: colors.mutedForeground,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
    },
    modalInstructList: {
      width: '100%',
      gap: 12,
      paddingVertical: 4,
    },
    modalInstructStep: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    modalInstructNum: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalInstructNumText: {
      color: '#fff',
      fontSize: 13,
      fontWeight: '900',
    },
    modalInstructText: {
      flex: 1,
      color: colors.foreground,
      fontSize: 14,
      fontWeight: '700',
      lineHeight: 19,
    },
    infoModalActions: {
      width: '100%',
      flexDirection: 'row',
      gap: 10,
      marginTop: 2,
    },
    infoModalSecondaryBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.card,
    },
    infoModalSecondaryText: {
      color: colors.foreground,
      fontSize: 13,
      fontWeight: '800',
    },
    infoModalPrimaryBtn: {
      flex: 1.5,
      minHeight: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
      paddingHorizontal: 10,
    },
    infoModalPrimaryText: {
      color: '#fff',
      fontSize: 13,
      fontWeight: '900',
      textAlign: 'center',
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      padding: 16,
      gap: 16,
      paddingBottom: 96,
    },
    mapSection: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    mapHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
      gap: 12,
    },
    mapTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.foreground,
    },
    mapSub: {
      fontSize: 13,
      color: colors.mutedForeground,
      marginTop: 2,
    },
    mapToggleBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.primary + '12',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.primary + '24',
    },
    journeyMapFrame: {
      marginHorizontal: -6,
      overflow: 'hidden',
    },
    viewMapBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: ACCENT + '12',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
    },
    viewMapBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: ACCENT,
    },
    sectionTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.mutedForeground,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    toolsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    selfServiceStack: {
      gap: 12,
    },
    toolCard: {
      width: '30%',
      flexGrow: 1,
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.background,
      borderRadius: 14,
      paddingVertical: 14,
      paddingHorizontal: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    toolIconBg: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toolCardLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.foreground,
      textAlign: 'center',
    },
    summaryPanel: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 12,
      shadowColor: '#10b981',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.1,
      shadowRadius: 10,
      elevation: 3,
    },
    summaryPanelHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    summaryCheckIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#16a34a',
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryPanelTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.foreground,
    },
    summaryPanelSub: {
      fontSize: 11,
      color: colors.mutedForeground,
      marginTop: 1,
    },
    dismissSummaryBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.muted,
    },
    summaryCardsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    summaryCard: {
      flex: 1,
      minWidth: '44%',
      borderRadius: 12,
      backgroundColor: colors.background,
      borderWidth: 1.5,
      padding: 12,
      alignItems: 'center',
      gap: 4,
    },
    summaryCardValue: {
      fontSize: 18,
      fontWeight: '800',
    },
    summaryCardLabel: {
      fontSize: 10,
      fontWeight: '600',
      color: colors.mutedForeground,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    shiftSummaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    shiftTypePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      backgroundColor: ACCENT + '10',
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    shiftTypePillText: {
      fontSize: 11,
      fontWeight: '700',
      color: ACCENT,
    },
    readyDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: '#22c55e',
    },
    addShiftCta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: '#10b9810c',
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: '#10b98130',
    },
    addShiftCtaIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: '#10b98118',
      alignItems: 'center',
      justifyContent: 'center',
    },
    addShiftCtaTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: '#10b981',
    },
    addShiftCtaSub: {
      fontSize: 11,
      color: colors.mutedForeground,
      marginTop: 1,
    },
    bottomBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: '#fff',
      borderTopWidth: 1,
      borderTopColor: '#e2e8f0',
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
      elevation: 20,
      zIndex: 100,
    },
    checkInBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      backgroundColor: '#16a34a',
      borderRadius: 20,
      paddingVertical: 20,
      shadowColor: '#16a34a',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.38,
      shadowRadius: 14,
      elevation: 10,
    },
    checkInBtnText: {
      fontSize: 19,
      fontWeight: '900',
      color: '#fff',
      letterSpacing: -0.3,
    },
    fingerprintSetupBtn: {
      backgroundColor: '#6366f1',
      shadowColor: '#6366f1',
    },
    companySetupBtn: {
      backgroundColor: '#0ea5e9',
      shadowColor: '#0ea5e9',
    },
    checkOutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: colors.destructive,
      borderRadius: 16,
      paddingVertical: 16,
    },
    checkOutBtnText: {
      color: '#fff',
      fontSize: 17,
      fontWeight: '800',
    },
    disabledBtn: {
      opacity: 0.6,
    },
    sheetOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    sheetCard: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      padding: 24,
      paddingBottom: Math.max(insets.bottom + 16, 32),
    },
    sheetHandle: {
      width: 40,
      height: 4,
      backgroundColor: colors.border,
      borderRadius: 2,
      alignSelf: 'center',
      marginBottom: 12,
    },
    earlyWarnIconRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    earlyWarnTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.foreground,
    },
    toolBodyText: {
      fontSize: 14,
      color: colors.mutedForeground,
      lineHeight: 20,
    },
    toolErrorText: {
      fontSize: 13,
      color: colors.destructive,
      textAlign: 'center',
      fontWeight: '600',
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.mutedForeground,
      marginBottom: 6,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    selectOptions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    selectOption: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    selectOptionText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.foreground,
    },
    dateInput: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1.5,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: colors.background,
    },
    dateInputText: {
      fontSize: 14,
      fontWeight: '500',
    },
    textInput: {
      backgroundColor: colors.background,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: colors.foreground,
      fontSize: 14,
    },
    textAreaInput: {
      backgroundColor: colors.background,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: colors.foreground,
      fontSize: 14,
      minHeight: 80,
      textAlignVertical: 'top',
    },
    earlyWarnProceedBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderRadius: 14,
      paddingVertical: 14,
    },
    earlyWarnProceedText: {
      fontSize: 15,
      fontWeight: '700',
      color: '#fff',
    },
    inlinePickerCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    pickerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    pickerHeaderButton: {
      minWidth: 72,
      paddingVertical: 8,
    },
    pickerTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.foreground,
    },
    pickerCancelText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.mutedForeground,
    },
    pickerDoneText: {
      fontSize: 15,
      fontWeight: '800',
      color: ACCENT,
      textAlign: 'right',
    },
    iosPicker: {
      width: '100%',
    },
    earlyWarnCancelBtn: {
      alignItems: 'center',
      paddingVertical: 12,
    },
    earlyWarnCancelText: {
      fontSize: 14,
      color: colors.mutedForeground,
    },
    toolSuccessIcon: {
      alignItems: 'center',
      paddingVertical: 16,
    },
    toolSuccessTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.foreground,
      textAlign: 'center',
      marginTop: 8,
    },
    toolSuccessBody: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'center',
      marginTop: 4,
      lineHeight: 20,
    },
  });
