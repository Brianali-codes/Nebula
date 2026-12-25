import { useEffect, useMemo } from 'react';
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { useMixer } from '../context/MixerContext';
import { TRANSLATIONS, type TranslationKey } from './translations';
import {
  getLanguageOption,
  isLocaleCode,
  type LanguagePreference,
  type LocaleCode,
} from './types';

export * from './types';
export type { TranslationKey };

export function detectSystemLocale(): LocaleCode {
  try {
    const raw = Intl.DateTimeFormat().resolvedOptions().locale;
    if (raw) {
      const base = raw.toLowerCase().split(/[-_]/)[0];
      if (isLocaleCode(base)) return base;
    }
  } catch {
    // Fallback to English if Intl is unavailable
  }
  return 'en';
}

export function resolveLocale(pref?: LanguagePreference): LocaleCode {
  if (!pref || pref === 'system') {
    return detectSystemLocale();
  }
  return isLocaleCode(pref) ? pref : 'en';
}

// Build i18next resource map from TRANSLATIONS
const resources = Object.fromEntries(
  Object.entries(TRANSLATIONS).map(([code, dict]) => [code, { translation: dict }])
);

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    compatibilityJSON: 'v4',
    resources,
    lng: detectSystemLocale(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // React Native handles escaping
    },
    returnNull: false,
  });
}

export { i18n };

export function useT() {
  const { prefs } = useMixer();
  const { t: i18nT } = useTranslation();

  const languagePref: LanguagePreference = prefs.language ?? 'system';
  const locale = useMemo(() => resolveLocale(languagePref), [languagePref]);
  const option = useMemo(() => getLanguageOption(locale), [locale]);

  // Keep i18next synced whenever prefs.language hydrates or changes
  useEffect(() => {
    if (i18n.language !== locale) {
      i18n.changeLanguage(locale);
    }
  }, [locale]);

  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    i18nT(key, vars);

  return {
    t,
    locale,
    languagePref,
    bcp47: option.bcp47,
    isRtl: Boolean(option.rtl),
    currentLanguageLabel: option.nativeName,
  };
}