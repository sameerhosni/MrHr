import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button } from '../components/Button';
import { api } from '../lib/api';
import { useMilestoneBus } from '../lib/milestoneBus';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Invite = {
  _id: string;
  email?: string;
  phone?: string;
  fullName?: string;
  role: string;
  department?: string;
  sentAt: string | null;
  acceptedAt: string | null;
};

function formatTime(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
}

function toHHMM(date: Date): string {
  const h = date.getHours().toString().padStart(2, '0');
  const m = date.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

const defaultStartTime = new Date();
defaultStartTime.setHours(9, 0, 0, 0);

const defaultEndTime = new Date();
defaultEndTime.setHours(17, 0, 0, 0);

export default function InviteMembers() {
  const { t } = useTranslation();
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [role, setRole] = useState<'employee' | 'manager'>('employee');
  const [department, setDepartment] = useState('');
  const [shiftStart, setShiftStart] = useState<Date>(defaultStartTime);
  const [shiftEnd, setShiftEnd] = useState<Date>(defaultEndTime);
  const [shiftStartLabel, setShiftStartLabel] = useState(formatTime(defaultStartTime));
  const [shiftEndLabel, setShiftEndLabel] = useState(formatTime(defaultEndTime));
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [channel, setChannel] = useState<string>('email');
  const [scheduledFor, setScheduledFor] = useState('');
  const qc = useQueryClient();
  const enqueue = useMilestoneBus((s) => s.enqueue);

  const { data } = useQuery({
    queryKey: ['invites'],
    queryFn: () => api<{ invites: Invite[] }>('/api/invites'),
  });

  const contactValid = EMAIL_RE.test(contact.trim());
  const scheduledForIso = scheduledFor ? new Date(`${scheduledFor}T09:00:00Z`).toISOString() : undefined;

  // Mutation: create shift → create invite
  const mut = useMutation({
    mutationFn: async () => {
      // 1. Create a shift with the selected times
      const shiftRes = await api<{ shift: { _id: string } }>('/api/shifts', {
        method: 'POST',
        body: JSON.stringify({
          name: `${formatTime(shiftStart)} – ${formatTime(shiftEnd)}`,
          type: 'custom',
          startTime: toHHMM(shiftStart),
          endTime: toHHMM(shiftEnd),
        }),
      });

      // 2. Create the invite with the new shift ID
      return api<{ milestone: any }>('/api/invites', {
        method: 'POST',
        body: JSON.stringify({
          ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
          ...(contactValid ? { email: contact.trim().toLowerCase() } : {}),
          role,
          ...(department.trim() ? { department: department.trim() } : {}),
          shiftId: shiftRes.shift._id,
          scheduledFor: scheduledForIso,
        }),
      });
    },
    onSuccess: (r) => {
      enqueue(r.milestone);
      setFullName('');
      setContact('');
      setRole('employee');
      setDepartment('');
      setShiftStart(defaultStartTime);
      setShiftEnd(defaultEndTime);
      setShiftStartLabel(formatTime(defaultStartTime));
      setShiftEndLabel(formatTime(defaultEndTime));
      setScheduledFor('');
      qc.invalidateQueries({ queryKey: ['invites'] });
      qc.invalidateQueries({ queryKey: ['shifts'] });
      Alert.alert(
        t('invite.createdTitle'),
        scheduledForIso ? t('invite.createdScheduled') : t('invite.createdSent'),
      );
    },
    onError: (e: any) => Alert.alert(t('common.error'), e.message),
  });

  const onStartChange = (event: DateTimePickerEvent, date?: Date) => {
    setShowStartPicker(Platform.OS === 'ios');
    if (event.type === 'set' && date) {
      setShiftStart(date);
      setShiftStartLabel(formatTime(date));
    }
  };

  const onEndChange = (event: DateTimePickerEvent, date?: Date) => {
    setShowEndPicker(Platform.OS === 'ios');
    if (event.type === 'set' && date) {
      setShiftEnd(date);
      setShiftEndLabel(formatTime(date));
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScreenHeader title={t('invite.title')} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={s.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
        >
          {/* Recipient Section */}
          <Text style={s.sectionHeader}>{t('invite.recipient')}</Text>
          <View style={s.card}>
            <View style={s.fieldRow}>
              <Text style={s.fieldLabel}>{t('invite.fullName')}</Text>
              <TextInput
                style={s.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Alex Carter"
                placeholderTextColor={colors.inkSubtle}
                autoCapitalize="words"
              />
            </View>
            <View style={s.divider} />
            <View style={s.fieldRow}>
              <Text style={s.fieldLabel}>{t('invite.contact')}</Text>
              <TextInput
                style={s.input}
                value={contact}
                onChangeText={setContact}
                placeholder="email@company.com"
                placeholderTextColor={colors.inkSubtle}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            <View style={s.divider} />
            <View style={s.fieldRow}>
              <Text style={s.fieldLabel}>{t('invite.role')}</Text>
              <View style={s.pills}>
                {(['employee', 'manager'] as const).map((r) => (
                  <Pressable key={r} onPress={() => setRole(r)} style={[s.pill, role === r && s.pillActive]}>
                    <Text style={[s.pillText, role === r && s.pillTextActive]}>
                      {t(`invite.roles.${r}`)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={s.divider} />
            <View style={s.fieldRow}>
              <Text style={s.fieldLabel}>{t('invite.department')}</Text>
              <TextInput
                style={s.input}
                value={department}
                onChangeText={setDepartment}
                placeholder={t('invite.departmentPlaceholder')}
                placeholderTextColor={colors.inkSubtle}
                autoCapitalize="words"
              />
            </View>
            <View style={s.divider} />
            <Text style={[s.fieldLabel, { paddingHorizontal: spacing.md, paddingTop: spacing.md }]}>
              {t('invite.shiftTime')}
            </Text>
            <View style={s.timeRow}>
              <Pressable style={s.timeField} onPress={() => setShowStartPicker(true)}>
                <MaterialCommunityIcons name="clock-outline" size={18} color={colors.primary} />
                <Text style={s.timeValue}>{shiftStartLabel}</Text>
                <Text style={s.timeHint}>{t('invite.startTimeHint')}</Text>
              </Pressable>
              <View style={s.timeArrow}>
                <MaterialCommunityIcons name="arrow-right" size={20} color={colors.inkMuted} />
              </View>
              <Pressable style={s.timeField} onPress={() => setShowEndPicker(true)}>
                <MaterialCommunityIcons name="clock-outline" size={18} color={colors.primary} />
                <Text style={s.timeValue}>{shiftEndLabel}</Text>
                <Text style={s.timeHint}>{t('invite.endTimeHint')}</Text>
              </Pressable>
            </View>
          </View>

          {/* iOS time pickers */}
          {Platform.OS === 'ios' && showStartPicker && (
            <DateTimePicker
              value={shiftStart}
              mode="time"
              display="spinner"
              onChange={onStartChange}
            />
          )}
          {Platform.OS === 'ios' && showEndPicker && (
            <DateTimePicker
              value={shiftEnd}
              mode="time"
              display="spinner"
              onChange={onEndChange}
            />
          )}

          {/* Android time pickers (modal) */}
          {Platform.OS === 'android' && showStartPicker && (
            <DateTimePicker
              value={shiftStart}
              mode="time"
              display="default"
              onChange={onStartChange}
            />
          )}
          {Platform.OS === 'android' && showEndPicker && (
            <DateTimePicker
              value={shiftEnd}
              mode="time"
              display="default"
              onChange={onEndChange}
            />
          )}

          {/* Channel & Schedule Section */}
          <Text style={s.sectionHeader}>{t('invite.channelSchedule')}</Text>
          <View style={s.card}>
            <View style={s.fieldRow}>
              <Text style={s.fieldLabel}>{t('invite.sendVia')}</Text>
              <View style={s.channelToggles}>
                <Pressable style={[s.channelBtn, s.channelBtnActive]}>
                  <Ionicons name="mail-outline" size={16} color="#fff" />
                  <Text style={s.channelBtnTextActive}>Email</Text>
                </Pressable>
              </View>
            </View>
            <View style={s.divider} />
            <Pressable
              style={s.dateRow}
              onPress={() => {
                if (scheduledFor) setScheduledFor('');
              }}
            >
              <Text style={s.fieldLabel}>{t('invite.sendAtLabel')}</Text>
              <View style={s.dateValueRow}>
                <Text style={[s.dateValue, !scheduledFor && s.datePlaceholder]}>
                  {scheduledFor || t('invite.sendAtPlaceholder')}
                </Text>
                <Ionicons name="calendar-outline" size={18} color={colors.inkMuted} />
              </View>
            </Pressable>
          </View>

          {/* Submit Button */}
          <Button
            title={scheduledForIso ? t('invite.schedule') : t('invite.sendInvite')}
            onPress={() => mut.mutate()}
            loading={mut.isPending}
            disabled={!contactValid || mut.isPending}
          />

          {/* Existing Invites */}
          <Text style={[s.sectionHeader, { marginTop: spacing.xl }]}>{t('invite.invites')}</Text>
          {data?.invites.map((i) => (
            <View key={i._id} style={s.item}>
              <View style={{ flex: 1 }}>
                <Text style={s.itemName}>
                  {i.fullName || i.email || i.phone || t('invite.unknownRecipient')}
                </Text>
                <Text style={s.itemMeta}>
                  {t(`invite.roles.${i.role}`, { defaultValue: i.role })}
                  {i.department ? ` · ${i.department}` : ''}
                  {' · '}
                  {i.acceptedAt
                    ? t('invite.statuses.accepted')
                    : i.sentAt
                      ? t('invite.statuses.sent')
                      : t('invite.statuses.scheduled')}
                </Text>
              </View>
              <Ionicons
                name={i.acceptedAt ? 'checkmark-circle' : i.sentAt ? 'paper-plane' : 'time-outline'}
                size={22}
                color={i.acceptedAt ? colors.success : colors.primary}
              />
            </View>
          ))}
          {!data?.invites.length && <Text style={s.emptyText}>{t('invite.none')}</Text>}
          <View style={{ height: spacing.xl }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl * 2,
  },
  sectionHeader: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  fieldRow: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
  },
  fieldLabel: {
    fontSize: typography.sizes.xs,
    color: colors.inkMuted,
    fontWeight: typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  input: {
    fontSize: typography.sizes.md,
    color: colors.ink,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 2,
  },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: {
    color: colors.inkMuted,
    textTransform: 'capitalize',
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
  },
  pillTextActive: { color: '#fff' },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  timeField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
  },
  timeValue: {
    fontSize: typography.sizes.sm,
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },
  timeHint: {
    fontSize: typography.sizes.xs,
    color: colors.inkMuted,
    opacity: 0.6,
  },
  timeArrow: {
    paddingHorizontal: spacing.xs,
  },
  emptyText: { color: colors.inkMuted, fontSize: typography.sizes.sm, marginTop: 2 },
  channelToggles: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 2,
  },
  channelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  channelBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  channelBtnText: {
    fontSize: typography.sizes.sm,
    color: colors.inkMuted,
    fontWeight: typography.weights.medium,
  },
  channelBtnTextActive: { color: '#fff' },
  dateRow: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  dateValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  dateValue: {
    fontSize: typography.sizes.md,
    color: colors.ink,
    fontWeight: typography.weights.medium,
  },
  datePlaceholder: { color: colors.inkSubtle },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemName: { color: colors.ink, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  itemMeta: { color: colors.inkMuted, fontSize: typography.sizes.xs, marginTop: 2 },
});
