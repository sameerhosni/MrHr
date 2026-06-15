import { useState, useMemo } from 'react';
import { ScrollView, Alert, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '../../lib/theme';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Field } from '../../components/Field';
import { DatePickerField } from '../../components/DatePickerField';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { validateDateAllowingPast, validateRequired } from '../../lib/validation';

export default function Absence() {
  const { t } = useTranslation();
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Absence dates can be past (reporting yesterday) or today, but not the future.
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d;
  }, []);
  // Allow up to 30 days in the past
  const minDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const dateError = !date ? t('selfService.date') + ' ' + t('common.required') : null;
  const reasonError = reason.trim().length < 5 ? t('selfService.minLength', { n: 5 }) : null;
  const isValid = !dateError && !reasonError;

  async function submit() {
    const newErrors: Record<string, string> = {};

    const validatedDateError = validateDateAllowingPast(date);
    if (validatedDateError) {
      newErrors.date = validatedDateError;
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
      await api('/api/requests/absence', { method: 'POST', body: JSON.stringify({ date, reason: reason.trim() }) });
      Alert.alert(t('selfService.submittedTitle'), t('selfService.submittedBody'));
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    } finally {
      setBusy(false);
    }
  }

  function handleDateChange(value: string) {
    setDate(value);
    setErrors((prev) => ({ ...prev, date: '' }));
  }

  function handleReasonChange(value: string) {
    setReason(value);
    setErrors((prev) => ({ ...prev, reason: '' }));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('selfService.absence')} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <DatePickerField
          label={t('selfService.date')}
          value={date}
          onChange={handleDateChange}
          minDate={minDate}
          maxDate={today}
          error={errors.date}
        />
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
