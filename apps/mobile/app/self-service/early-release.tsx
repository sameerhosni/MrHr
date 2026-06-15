import { useState } from 'react';
import { ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '../../lib/theme';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Field } from '../../components/Field';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { validateRequired } from '../../lib/validation';

export default function EarlyRelease() {
  const { t } = useTranslation();
  const { data } = useQuery({ queryKey: ['active'], queryFn: () => api<{ attendance: any }>('/api/attendance/active') });
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const attendanceId = data?.attendance?._id;

  const reasonError = reason.trim().length < 5 ? t('selfService.minLength', { n: 5 }) : null;
  const noShiftError = !attendanceId ? t('shift.noShifts') : null;
  const isValid = !reasonError && !noShiftError;

  async function submit() {
    const newErrors: Record<string, string> = {};

    const requiredReasonError = validateRequired(reason, t('selfService.reason'));
    if (requiredReasonError) {
      newErrors.reason = requiredReasonError;
    }
    if (noShiftError) {
      newErrors.attendance = noShiftError;
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setBusy(true);
    setErrors({});
    try {
      await api('/api/requests/early-release', {
        method: 'POST',
        body: JSON.stringify({ attendanceId, reason: reason.trim() }),
      });
      Alert.alert(t('selfService.submittedTitle'), t('selfService.submittedBody'));
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    } finally {
      setBusy(false);
    }
  }

  function handleReasonChange(value: string) {
    setReason(value);
    setErrors((prev) => ({ ...prev, reason: '' }));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('selfService.earlyRelease')} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <Field
          label={t('selfService.reason')}
          value={reason}
          onChangeText={handleReasonChange}
          multiline
          error={errors.reason || errors.attendance}
        />
        <Button title={t('selfService.submit')} onPress={submit} loading={busy} disabled={!isValid} />
      </ScrollView>
    </SafeAreaView>
  );
}
