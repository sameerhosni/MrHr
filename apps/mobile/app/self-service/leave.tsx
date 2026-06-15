import { useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../../lib/theme';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Field } from '../../components/Field';
import { DatePickerField } from '../../components/DatePickerField';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { validateDateForLeave, validateRequired } from '../../lib/validation';

const TYPES = ['annual', 'sick', 'casual', 'unpaid'] as const;

export default function Leave() {
  const { t } = useTranslation();
  const [type, setType] = useState<(typeof TYPES)[number]>('annual');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const startError = !startDate ? t('selfService.startDate') + ' ' + t('common.required') : null;
  const endError = !endDate
    ? t('selfService.endDate') + ' ' + t('common.required')
    : startDate && endDate < startDate
      ? t('selfService.endBeforeStart')
      : null;
  const reasonError = reason.trim().length === 0 ? t('selfService.reason') + ' ' + t('common.required') : null;

  const isValid = !startError && !endError && !reasonError;

  async function submit() {
    const newErrors: Record<string, string> = {};

    const startDateError = validateDateForLeave(startDate);
    if (startDateError) {
      newErrors.startDate = startDateError;
    }

    const endDateError = validateDateForLeave(endDate);
    if (endDateError) {
      newErrors.endDate = endDateError;
    }

    if (!newErrors.startDate && !newErrors.endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (start > end) {
        newErrors.endDate = t('selfService.endBeforeStart');
      }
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
      await api('/api/requests/leave', {
        method: 'POST',
        body: JSON.stringify({ type, startDate, endDate, reason: reason.trim() }),
      });
      Alert.alert(t('selfService.submittedTitle'), t('selfService.submittedBody'));
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    } finally {
      setBusy(false);
    }
  }

  function handleStartDateChange(value: string) {
    setStartDate(value);
    setErrors((prev) => ({ ...prev, startDate: '', endDate: '' }));
  }

  function handleEndDateChange(value: string) {
    setEndDate(value);
    setErrors((prev) => ({ ...prev, startDate: '', endDate: '' }));
  }

  function handleReasonChange(value: string) {
    setReason(value);
    setErrors((prev) => ({ ...prev, reason: '' }));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title={t('selfService.leave')} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>{t('selfService.type')}</Text>
        <View style={styles.pills}>
          {TYPES.map((tp) => (
            <Pressable key={tp} onPress={() => setType(tp)} style={[styles.pill, type === tp && styles.pillActive]}>
              <Text style={[styles.pillText, type === tp && styles.pillTextActive]}>{tp}</Text>
            </Pressable>
          ))}
        </View>
        <DatePickerField
          label={t('selfService.startDate')}
          value={startDate}
          onChange={handleStartDateChange}
          minDate={today}
          error={errors.startDate}
        />
        <DatePickerField
          label={t('selfService.endDate')}
          value={endDate}
          onChange={handleEndDateChange}
          minDate={startDate ? new Date(startDate) : today}
          error={errors.endDate}
        />
        <Field
          label={t('selfService.reason')}
          value={reason}
          onChangeText={handleReasonChange}
          multiline
          error={errors.reason}
        />
        <Button title={t('selfService.submit')} onPress={submit} loading={busy} disabled={!isValid && Object.keys(errors).length === 0} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: { padding: spacing.lg, gap: spacing.md },
  label: { fontSize: typography.sizes.sm, color: colors.inkMuted, fontWeight: typography.weights.medium },
  pills: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { color: colors.inkMuted, textTransform: 'capitalize', fontSize: typography.sizes.sm },
  pillTextActive: { color: '#fff' },
});
