import { useState } from 'react';
import { ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '../../lib/theme';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Field } from '../../components/Field';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { validateMessage } from '../../lib/validation';

const MIN = 5;
const MAX = 1000;

export default function Contact() {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const trimmed = message.trim();
  const tooShort = trimmed.length < MIN;
  const tooLong = trimmed.length > MAX;
  const messageError = tooShort
    ? t('selfService.minLength', { n: MIN })
    : tooLong
      ? `${t('common.error')} (${trimmed.length}/${MAX})`
      : null;
  const isValid = !messageError;

  async function submit() {
    const newErrors: Record<string, string> = {};

    const validatedMessageError = validateMessage(message);
    if (validatedMessageError) {
      newErrors.message = validatedMessageError;
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setBusy(true);
    setErrors({});
    try {
      await api('/api/requests/contact', { method: 'POST', body: JSON.stringify({ message: trimmed }) });
      Alert.alert(t('selfService.submittedTitle'), t('selfService.submittedBody'));
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    } finally {
      setBusy(false);
    }
  }

  function handleMessageChange(value: string) {
    setMessage(value);
    setErrors((prev) => ({ ...prev, message: '' }));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('selfService.contact')} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <Field
          label={t('selfService.message')}
          value={message}
          onChangeText={handleMessageChange}
          multiline
          error={errors.message}
        />
        <Button title={t('selfService.send')} onPress={submit} loading={busy} disabled={!isValid} />
      </ScrollView>
    </SafeAreaView>
  );
}
