// The languages of the app. Uzbek (Latin script) is the original and the
// fallback; "oz" is the same Uzbek in Cyrillic script (made from it, see
// cyrillic.ts); Russian is a full translation.
export type Lang = 'uz' | 'oz' | 'ru';

export const LANGS: Lang[] = ['uz', 'oz', 'ru'];

// Each language is named in itself.
export const LANGUAGE_NAMES: Record<Lang, string> = { uz: "O'zbekcha", oz: 'Ўзбекча', ru: 'Русский' };

// Russian nouns take three forms after a number: 1 вопрос, 2 вопроса,
// 5 вопросов. Uzbek has one, so its entries are plain strings.
export interface Plural {
  one: string;
  few: string;
  many: string;
}

export type Entry = string | Plural;

export type Vars = Record<string, string | number>;

// What the server calls each language: questions, signs and reminders are
// served in it (falling back to Uzbek Latin where a question has no
// translation).
export function apiLocale(lang: Lang): string {
  return lang === 'ru' ? 'ru' : lang === 'oz' ? 'uz-Cyrl-UZ' : 'uz-Latn-UZ';
}

// The BCP 47 tag for <html lang> and lang attributes.
export function htmlLang(lang: Lang): string {
  return lang === 'oz' ? 'uz-Cyrl' : lang;
}

export function isLang(v: unknown): v is Lang {
  return v === 'uz' || v === 'oz' || v === 'ru';
}
