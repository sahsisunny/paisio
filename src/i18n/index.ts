import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ar from './locales/ar.json';
import bn from './locales/bn.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import gu from './locales/gu.json';
import hi from './locales/hi.json';
import id from './locales/id.json';
import it from './locales/it.json';
import ja from './locales/ja.json';
import kn from './locales/kn.json';
import ko from './locales/ko.json';
import ml from './locales/ml.json';
import mr from './locales/mr.json';
import or from './locales/or.json';
import pa from './locales/pa.json';
import pt from './locales/pt.json';
import ru from './locales/ru.json';
import ta from './locales/ta.json';
import te from './locales/te.json';
import tr from './locales/tr.json';
import ur from './locales/ur.json';
import zh from './locales/zh.json';

export type TranslationSchema = typeof en;

export type ResolvedLanguage =
  | 'en'
  | 'hi'
  | 'mr'
  | 'ta'
  | 'te'
  | 'bn'
  | 'gu'
  | 'kn'
  | 'ml'
  | 'pa'
  | 'or'
  | 'ur'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'ar'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'ru'
  | 'id'
  | 'it'
  | 'tr';

export type Language = 'system' | ResolvedLanguage;

type PartialLocale = Partial<{
  [K in keyof TranslationSchema]: TranslationSchema[K] extends Record<string, string>
    ? Partial<TranslationSchema[K]>
    : TranslationSchema[K];
}>;

function mergeWithBase(partial: PartialLocale): TranslationSchema {
  return {
    appName: partial.appName ?? en.appName,
    tagline: partial.tagline ?? en.tagline,
    common: { ...en.common, ...(partial.common ?? {}) },
    tabs: { ...en.tabs, ...(partial.tabs ?? {}) },
    onboarding: { ...en.onboarding, ...(partial.onboarding ?? {}) },
    home: { ...en.home, ...(partial.home ?? {}) },
    ledger: { ...en.ledger, ...(partial.ledger ?? {}) },
    groups: { ...en.groups, ...(partial.groups ?? {}) },
    loans: { ...en.loans, ...(partial.loans ?? {}) },
    insights: { ...en.insights, ...(partial.insights ?? {}) },
    lock: { ...en.lock, ...(partial.lock ?? {}) },
  };
}

const RAW_LOCALES: Record<ResolvedLanguage, PartialLocale> = {
  en,
  hi,
  mr,
  ta,
  te,
  bn,
  gu,
  kn,
  ml,
  pa,
  or,
  ur,
  es,
  fr,
  de,
  pt,
  ar,
  zh,
  ja,
  ko,
  ru,
  id,
  it,
  tr,
};

const resources = (Object.keys(RAW_LOCALES) as ResolvedLanguage[]).reduce(
  (acc, code) => {
    acc[code] = { translation: code === 'en' ? en : mergeWithBase(RAW_LOCALES[code]) };
    return acc;
  },
  {} as Record<ResolvedLanguage, { translation: TranslationSchema }>
);

const SUPPORTED_SET = new Set<string>(Object.keys(RAW_LOCALES));

export function detectDeviceLanguage(): ResolvedLanguage {
  try {
    const locales = getLocales();
    for (const loc of locales) {
      const code = loc.languageCode?.toLowerCase();
      if (code && SUPPORTED_SET.has(code)) {
        return code as ResolvedLanguage;
      }
    }
  } catch {
    // Fallback to English if native localization is unavailable (e.g. Jest)
  }
  return 'en';
}

export function resolveLanguageCode(lang: Language): ResolvedLanguage {
  if (lang === 'system') return detectDeviceLanguage();
  return SUPPORTED_SET.has(lang) ? lang : 'en';
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: detectDeviceLanguage(),
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
}

export default i18n;
