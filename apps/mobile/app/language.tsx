import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { I18nManager } from 'react-native';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { setLanguage, type Language } from '../lib/i18n';

const OPTIONS: { code: Language; labelKey: string }[] = [
  { code: 'ar', labelKey: 'language.arabic' },
  { code: 'en', labelKey: 'language.english' },
];

export default function LanguageScreen() {
  const { t, i18n } = useTranslation();
  const current = (i18n.language as Language) ?? 'ar';

  const onPick = async (code: Language) => {
    if (code === current) return;
    const willToggleRtl = code === 'ar' !== I18nManager.isRTL;
    await setLanguage(code);
    if (willToggleRtl) {
      Alert.alert(t('language.restartRequired'), t('language.restartBody'), [{ text: t('common.ok'), onPress: () => router.back() }]);
    } else {
      router.back();
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('language.title')} />
      <View style={styles.container}>
        {OPTIONS.map((o) => (
          <Pressable key={o.code} onPress={() => onPick(o.code)} style={styles.row}>
            <Text style={styles.label}>{t(o.labelKey)}</Text>
            {current === o.code && <Ionicons name="checkmark" size={22} color={colors.primary} />}
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { fontSize: typography.sizes.md, color: colors.ink, fontWeight: typography.weights.medium },
});
