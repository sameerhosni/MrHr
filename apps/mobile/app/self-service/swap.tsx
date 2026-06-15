import { useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Alert, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../../lib/theme';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Field } from '../../components/Field';
import { DatePickerField } from '../../components/DatePickerField';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { validateDateAllowingPast, validateRequired } from '../../lib/validation';

type Member = { id: string; name: string; email: string };

export default function Swap() {
  const { t } = useTranslation();
  const me = useAuth((s) => s.user);
  const [attendanceDate, setAttendanceDate] = useState('');
  const [swapWithUserId, setSwapWithUserId] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Pull team members from /teams/me — only available if user is on a team
  const { data: teamData } = useQuery({
    queryKey: ['my-team'],
    queryFn: () => api<{ team: any; members: Member[] }>('/api/teams/me').catch(() => ({ team: null, members: [] })),
  });
  const colleagues = (teamData?.members ?? []).filter((m) => m.id !== me?.id);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const dateError = !attendanceDate ? t('selfService.date') + ' ' + t('common.required') : null;
  const swapError = !swapWithUserId ? t('selfService.swapWith') + ' ' + t('common.required') : null;
  const reasonError = reason.trim().length < 5 ? t('selfService.minLength', { n: 5 }) : null;
  const isValid = !dateError && !swapError && !reasonError;

  async function submit() {
    const newErrors: Record<string, string> = {};

    const validatedDateError = validateDateAllowingPast(attendanceDate);
    if (validatedDateError) {
      newErrors.attendanceDate = validatedDateError;
    }

    if (!swapWithUserId) {
      newErrors.swapWithUserId = `${t('selfService.swapWith')} ${t('common.required')}`;
    }

    const requiredReasonError = validateRequired(reason, t('selfService.reason'));
    if (requiredReasonError) {
      newErrors.reason = requiredReasonError;
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setBusy(true);
    setErrors({});
    try {
      await api('/api/requests/swap', {
        method: 'POST',
        body: JSON.stringify({ attendanceDate, swapWithUserId, reason: reason.trim() }),
      });
      Alert.alert(t('selfService.submittedTitle'), t('selfService.submittedBody'));
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    } finally {
      setBusy(false);
    }
  }

  function handleDateChange(value: string) {
    setAttendanceDate(value);
    setErrors((prev) => ({ ...prev, attendanceDate: '' }));
  }

  function handleUserIdChange(value: string) {
    setSwapWithUserId(value);
    setErrors((prev) => ({ ...prev, swapWithUserId: '' }));
  }

  function handleReasonChange(value: string) {
    setReason(value);
    setErrors((prev) => ({ ...prev, reason: '' }));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('selfService.swap')} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <DatePickerField
          label={t('selfService.date')}
          value={attendanceDate}
          onChange={handleDateChange}
          minDate={today}
          error={errors.attendanceDate}
        />
        <Text style={styles.label}>{t('selfService.swapWith')}</Text>
        {colleagues.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('selfService.selectColleague')}</Text>
          </View>
        ) : (
          <View style={styles.colleagues}>
            {colleagues.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => handleUserIdChange(c.id)}
                style={[styles.colleague, swapWithUserId === c.id && styles.colleagueActive]}
              >
                <Text
                  style={[styles.colleagueName, swapWithUserId === c.id && styles.colleagueNameActive]}
                >
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        {errors.swapWithUserId ? <Text style={styles.error}>{errors.swapWithUserId}</Text> : null}
        <Field
          label={t('selfService.reason')}
          value={reason}
          onChangeText={handleReasonChange}
          multiline
          error={errors.reason}
        />
        <Button title={t('selfService.submit')} onPress={submit} loading={busy} disabled={!isValid} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: typography.sizes.sm, color: colors.inkMuted, fontWeight: typography.weights.medium },
  colleagues: { gap: 6 },
  colleague: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  colleagueActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  colleagueName: { color: colors.ink, fontWeight: typography.weights.medium },
  colleagueNameActive: { color: colors.primaryDark, fontWeight: typography.weights.bold },
  empty: { backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  emptyText: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  error: { color: colors.danger, fontSize: typography.sizes.xs },
});
