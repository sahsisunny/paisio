import { useEffect } from 'react';
import i18n, {
  Language,
  ResolvedLanguage,
  TranslationSchema,
  detectDeviceLanguage,
  resolveLanguageCode,
} from './index';

export type { Language, ResolvedLanguage, TranslationSchema };
export { detectDeviceLanguage, resolveLanguageCode };

export interface LanguageOption {
  code: Language;
  nativeLabel: string;
  englishName: string;
  region: 'system' | 'india' | 'global';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'system', nativeLabel: 'System Default', englishName: 'Device Language', region: 'system' },

  // India
  { code: 'en', nativeLabel: 'English', englishName: 'English', region: 'india' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishName: 'Hindi', region: 'india' },
  { code: 'mr', nativeLabel: 'मराठी', englishName: 'Marathi', region: 'india' },
  { code: 'ta', nativeLabel: 'தமிழ்', englishName: 'Tamil', region: 'india' },
  { code: 'te', nativeLabel: 'తెలుగు', englishName: 'Telugu', region: 'india' },
  { code: 'bn', nativeLabel: 'বাংলা', englishName: 'Bengali', region: 'india' },
  { code: 'gu', nativeLabel: 'ગુજરાતી', englishName: 'Gujarati', region: 'india' },
  { code: 'kn', nativeLabel: 'ಕನ್ನಡ', englishName: 'Kannada', region: 'india' },
  { code: 'ml', nativeLabel: 'മലയാളം', englishName: 'Malayalam', region: 'india' },
  { code: 'pa', nativeLabel: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', region: 'india' },
  { code: 'or', nativeLabel: 'ଓଡ଼ିଆ', englishName: 'Odia', region: 'india' },
  { code: 'ur', nativeLabel: 'اردو', englishName: 'Urdu', region: 'india' },

  // Global
  { code: 'es', nativeLabel: 'Español', englishName: 'Spanish', region: 'global' },
  { code: 'fr', nativeLabel: 'Français', englishName: 'French', region: 'global' },
  { code: 'de', nativeLabel: 'Deutsch', englishName: 'German', region: 'global' },
  { code: 'pt', nativeLabel: 'Português', englishName: 'Portuguese', region: 'global' },
  { code: 'ar', nativeLabel: 'العربية', englishName: 'Arabic', region: 'global' },
  { code: 'zh', nativeLabel: '中文', englishName: 'Chinese', region: 'global' },
  { code: 'ja', nativeLabel: '日本語', englishName: 'Japanese', region: 'global' },
  { code: 'ko', nativeLabel: '한국어', englishName: 'Korean', region: 'global' },
  { code: 'ru', nativeLabel: 'Русский', englishName: 'Russian', region: 'global' },
  { code: 'id', nativeLabel: 'Bahasa Indonesia', englishName: 'Indonesian', region: 'global' },
  { code: 'it', nativeLabel: 'Italiano', englishName: 'Italian', region: 'global' },
  { code: 'tr', nativeLabel: 'Türkçe', englishName: 'Turkish', region: 'global' },
];

export const LANGUAGE_LABELS: Record<Language, string> = LANGUAGE_OPTIONS.reduce(
  (acc, item) => {
    acc[item.code] = item.nativeLabel;
    return acc;
  },
  {} as Record<Language, string>
);

export function getLanguageDisplayName(lang: Language): string {
  if (lang === 'system') {
    const detected = detectDeviceLanguage();
    return `System (${LANGUAGE_LABELS[detected]})`;
  }
  const opt = LANGUAGE_OPTIONS.find((o) => o.code === lang);
  if (!opt) return 'English';
  return opt.nativeLabel === opt.englishName
    ? opt.nativeLabel
    : `${opt.nativeLabel} · ${opt.englishName}`;
}

export function useT(lang: Language): TranslationSchema {
  const resolved = resolveLanguageCode(lang);

  useEffect(() => {
    if (i18n.language !== resolved) {
      void i18n.changeLanguage(resolved);
    }
  }, [resolved]);

  return (i18n.getResourceBundle(resolved, 'translation') ??
    i18n.getResourceBundle('en', 'translation')) as TranslationSchema;
}
