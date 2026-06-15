import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nManager } from 'react-native';
import { en, ar } from './strings';

export type Language = 'ar' | 'en';

const STORAGE_KEY = 'availo_lang';

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, ar: { translation: ar } },
    lng: 'ar',
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    compatibilityJSON: 'v3',
    initImmediate: false,
    react: { useSuspense: false },
  });
}

export async function bootstrapI18n(): Promise<Language> {
  const stored = (await AsyncStorage.getItem(STORAGE_KEY)) as Language | null;
  const lng: Language = stored ?? 'ar';

  if (i18n.language !== lng) {
    await i18n.changeLanguage(lng);
  }

  applyRtl(lng);
  return lng;
}

export async function setLanguage(lng: Language) {
  await AsyncStorage.setItem(STORAGE_KEY, lng);
  await i18n.changeLanguage(lng);
  applyRtl(lng);
}

export function applyRtl(lng: Language) {
  const shouldBeRtl = lng === 'ar';
  if (I18nManager.isRTL !== shouldBeRtl) {
    try {
      I18nManager.allowRTL(shouldBeRtl);
      I18nManager.forceRTL(shouldBeRtl);
    } catch {}
  }
}

export function isRtl(lng?: string) {
  return (lng ?? i18n.language) === 'ar';
}

export default i18n;
