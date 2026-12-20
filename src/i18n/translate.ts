import { toCyrillic } from './cyrillic';
import { ru } from './ru';
import { uz, type MessageKey } from './uz';
import type { Entry, Lang, Plural, Vars } from './types';

// Uzbek Cyrillic is Uzbek written in the other script.
const oz = Object.fromEntries(
  Object.entries(uz as Record<MessageKey, Entry>).map(([k, v]) => [
    k,
    typeof v === 'string' ? toCyrillic(v) : { one: toCyrillic(v.one), few: toCyrillic(v.few), many: toCyrillic(v.many) },
  ]),
) as Record<MessageKey, Entry>;

const DICTS: Record<Lang, Record<MessageKey, Entry>> = { uz, oz, ru };

// Russian: 1, 21, 101 → one; 2–4, 22–24 → few; 0, 5–20, 25–30 → many.
// A fraction takes the genitive singular ("2,5 минуты"), which is "few".
export function pluralForm(lang: Lang, n: number): keyof Plural {
  if (lang !== 'ru') return 'many';
  if (!Number.isInteger(n)) return 'few';
  const abs = Math.abs(n);
  const m10 = abs % 10;
  const m100 = abs % 100;
  if (m10 === 1 && m100 !== 11) return 'one';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'few';
  return 'many';
}

// The number that picks the plural form: "count" when given, else "n".
function countOf(vars?: Record<string, unknown>): number {
  if (typeof vars?.count === 'number') return vars.count;
  if (typeof vars?.n === 'number') return vars.n;
  return 0;
}

// The template for a key, its plural form chosen; Uzbek fills any gap.
export function template(lang: Lang, key: MessageKey, vars?: Record<string, unknown>): string {
  const entry = DICTS[lang][key] ?? uz[key];
  if (typeof entry === 'string') return entry;
  return entry[pluralForm(lang, countOf(vars))];
}

export function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

// t() outside React (and the implementation of useT's t).
export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  return interpolate(template(lang, key, vars), vars);
}

const MONTHS: Record<Lang, string[]> = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  // Genitive: "5 марта".
  oz: ['январ', 'феврал', 'март', 'апрел', 'май', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
};

// "5-mart" / "5-март" / "5 марта".
export function formatDayMonth(date: Date, lang: Lang): string {
  const month = MONTHS[lang][date.getMonth()];
  return lang === 'ru' ? `${date.getDate()} ${month}` : `${date.getDate()}-${month}`;
}
