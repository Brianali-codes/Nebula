export type LocaleCode =
  | 'en'
  | 'sw'
  | 'zh'
  | 'hi'
  | 'es'
  | 'fr'
  | 'ar'
  | 'bn'
  | 'pt'
  | 'ru'
  | 'ur'
  | 'id'
  | 'de'
  | 'ja'
  | 'ko'
  | 'tr'
  | 'vi'
  | 'it'
  | 'th'
  | 'pl';

export type LanguagePreference = 'system' | LocaleCode;

export interface LanguageOption {
  code: LocaleCode;
  nativeName: string;
  englishName: string;
  bcp47: string;
  rtl?: boolean;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', bcp47: 'en-US' },
  { code: 'sw', nativeName: 'Kiswahili', englishName: 'Swahili', bcp47: 'sw-KE' },
  { code: 'zh', nativeName: '中文', englishName: 'Mandarin Chinese', bcp47: 'zh-CN' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', bcp47: 'hi-IN' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', bcp47: 'es-ES' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', bcp47: 'fr-FR' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', bcp47: 'ar-SA', rtl: true },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', bcp47: 'bn-BD' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', bcp47: 'pt-BR' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', bcp47: 'ru-RU' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', bcp47: 'ur-PK', rtl: true },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', bcp47: 'id-ID' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', bcp47: 'de-DE' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', bcp47: 'ja-JP' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', bcp47: 'ko-KR' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', bcp47: 'tr-TR' },
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', bcp47: 'vi-VN' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', bcp47: 'it-IT' },
  { code: 'th', nativeName: 'ไทย', englishName: 'Thai', bcp47: 'th-TH' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish', bcp47: 'pl-PL' },
];

const SUPPORTED_SET = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

export function isLocaleCode(value: unknown): value is LocaleCode {
  return typeof value === 'string' && SUPPORTED_SET.has(value);
}

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === 'system' || isLocaleCode(value);
}

export function getLanguageOption(code: LocaleCode): LanguageOption {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0];
}