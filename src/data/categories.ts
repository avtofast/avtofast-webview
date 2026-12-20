import {
  BookOpenText,
  Car,
  GitFork,
  Route,
  ShieldCheck,
  Signpost,
  TrafficCone,
  Truck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Lang } from '@/i18n/types';
import { toCyrillic } from '@/i18n/cyrillic';

// Display metadata for the syllabus. The keys are the backend's topic keys
// (domain.Topics), which follow the Yo'l harakati qoidalari: one topic per
// chapter or appendix section, grouped under eight headings. GET /topics also
// returns each topic's title and group; this copy exists so that screens which
// only hold a question's category (practice, exam) can name it without a
// round trip. Anything the backend adds later still renders, through
// categoryMeta's fallback, until it is given a row here.
//
// Every title is bilingual. Uzbek screens keep the server's own title (it is
// the same text); Russian screens use the Russian title here, looked up by
// key, because the server sends topic and group titles in Uzbek only.

// Uzbek and Russian; the Cyrillic interface spells the Uzbek in Cyrillic.
type Bi = { uz: string; ru: string };

function pick(bi: Bi | undefined, lang: Lang): string | undefined {
  if (!bi) return undefined;
  return lang === 'oz' ? toCyrillic(bi.uz) : bi[lang];
}

export interface TopicGroupMeta {
  title: Bi;
  icon: LucideIcon;
  color: string;
}

export const TOPIC_GROUPS: Record<string, TopicGroupMeta> = {
  signs: { title: { uz: "Yo'l belgilari", ru: 'Дорожные знаки' }, icon: Signpost, color: '#2563EB' },
  intersections: { title: { uz: 'Chorrahalar', ru: 'Перекрёстки' }, icon: GitFork, color: '#DC2626' },
  signals: { title: { uz: 'Ishoralar va chiziqlar', ru: 'Сигналы и разметка' }, icon: TrafficCone, color: '#D97706' },
  maneuvers: { title: { uz: 'Asosiy manyovrlar', ru: 'Основные манёвры' }, icon: Route, color: '#16A34A' },
  special: { title: { uz: 'Maxsus vaziyatlar', ru: 'Особые условия движения' }, icon: Car, color: '#0891B2' },
  general: { title: { uz: 'Umumiy qoidalar', ru: 'Общие положения' }, icon: BookOpenText, color: '#0D9488' },
  transport: { title: { uz: "Tashish va qo'shimcha talablar", ru: 'Перевозки и дополнительные требования' }, icon: Truck, color: '#7C3AED' },
  safety: { title: { uz: 'Xavfsizlik va texnik holat', ru: 'Безопасность и техническое состояние' }, icon: ShieldCheck, color: '#DB2777' },
};

export const TOPIC_GROUP_ORDER = Object.keys(TOPIC_GROUPS);

interface TopicRow {
  title: Bi;
  group: string;
  // What the topic covers in the Rules, shown under its name.
  source: Bi;
}

// "YHQ 14-bob" is "ПДД, гл. 14"; "1-ilova, 1-bo'lim" is "прил. 1, разд. 1";
// "band" is "п.".
const TOPICS: Record<string, TopicRow> = {
  signs_warning: {
    title: { uz: 'Ogohlantiruvchi belgilar', ru: 'Предупреждающие знаки' },
    group: 'signs',
    source: { uz: "YHQ 1-ilova, 1-bo'lim", ru: 'ПДД, прил. 1, разд. 1' },
  },
  signs_priority: {
    title: { uz: 'Imtiyoz belgilari', ru: 'Знаки приоритета' },
    group: 'signs',
    source: { uz: "YHQ 1-ilova, 2-bo'lim", ru: 'ПДД, прил. 1, разд. 2' },
  },
  signs_prohibitory: {
    title: { uz: 'Taqiqlovchi belgilar', ru: 'Запрещающие знаки' },
    group: 'signs',
    source: { uz: "YHQ 1-ilova, 3-bo'lim", ru: 'ПДД, прил. 1, разд. 3' },
  },
  signs_mandatory: {
    title: { uz: 'Buyuruvchi belgilar', ru: 'Предписывающие знаки' },
    group: 'signs',
    source: { uz: "YHQ 1-ilova, 4-bo'lim", ru: 'ПДД, прил. 1, разд. 4' },
  },
  signs_information: {
    title: { uz: "Axborot-ko'rsatgich belgilari", ru: 'Информационно-указательные знаки' },
    group: 'signs',
    source: { uz: "YHQ 1-ilova, 5-bo'lim", ru: 'ПДД, прил. 1, разд. 5' },
  },
  signs_service: {
    title: { uz: 'Servis belgilari', ru: 'Знаки сервиса' },
    group: 'signs',
    source: { uz: "YHQ 1-ilova, 6-bo'lim", ru: 'ПДД, прил. 1, разд. 6' },
  },
  signs_additional: {
    title: { uz: "Qo'shimcha axborot belgilari", ru: 'Знаки дополнительной информации' },
    group: 'signs',
    source: { uz: "YHQ 1-ilova, 7-bo'lim", ru: 'ПДД, прил. 1, разд. 7' },
  },

  intersections_general: {
    title: { uz: 'Chorrahalarda harakatlanish', ru: 'Проезд перекрёстков' },
    group: 'intersections',
    source: { uz: 'YHQ 14-bob', ru: 'ПДД, гл. 14' },
  },
  intersections_regulated: {
    title: { uz: 'Tartibga solingan chorrahalar', ru: 'Регулируемые перекрёстки' },
    group: 'intersections',
    source: { uz: 'YHQ 15-bob', ru: 'ПДД, гл. 15' },
  },
  intersections_equal: {
    title: { uz: 'Tartibga solinmagan teng ahamiyatli chorrahalar', ru: 'Нерегулируемые перекрёстки равнозначных дорог' },
    group: 'intersections',
    source: { uz: 'YHQ 16-bob, 105, 107–108-bandlar', ru: 'ПДД, гл. 16, п. 105, 107–108' },
  },
  intersections_main_road: {
    title: { uz: "Tartibga solinmagan chorrahalar: asosiy yo'l", ru: 'Нерегулируемые перекрёстки: главная дорога' },
    group: 'intersections',
    source: { uz: 'YHQ 16-bob, 104-band', ru: 'ПДД, гл. 16, п. 104' },
  },
  intersections_main_road_turns: {
    title: { uz: "Asosiy yo'lning yo'nalishi o'zgaradigan chorrahalar", ru: 'Перекрёстки, где главная дорога меняет направление' },
    group: 'intersections',
    source: { uz: 'YHQ 16-bob, 106-band', ru: 'ПДД, гл. 16, п. 106' },
  },

  signals_traffic_lights: {
    title: { uz: 'Svetofor ishoralari', ru: 'Сигналы светофора' },
    group: 'signals',
    source: { uz: 'YHQ 7-bob, 30–37-bandlar', ru: 'ПДД, гл. 7, п. 30–37' },
  },
  signals_regulator: {
    title: { uz: 'Tartibga soluvchining ishoralari', ru: 'Сигналы регулировщика' },
    group: 'signals',
    source: { uz: 'YHQ 7-bob, 38–43-bandlar', ru: 'ПДД, гл. 7, п. 38–43' },
  },
  signals_warning: {
    title: { uz: 'Ogohlantiruvchi va avariya ishoralari', ru: 'Предупредительные сигналы и аварийная сигнализация' },
    group: 'signals',
    source: { uz: 'YHQ 8-bob', ru: 'ПДД, гл. 8' },
  },
  markings_horizontal: {
    title: { uz: 'Yotiq chiziqlar', ru: 'Горизонтальная разметка' },
    group: 'signals',
    source: { uz: "YHQ 2-ilova, 1-bo'lim", ru: 'ПДД, прил. 2, разд. 1' },
  },
  markings_vertical: {
    title: { uz: 'Tik chiziqlar', ru: 'Вертикальная разметка' },
    group: 'signals',
    source: { uz: "YHQ 2-ilova, 2-bo'lim", ru: 'ПДД, прил. 2, разд. 2' },
  },

  maneuvering: {
    title: { uz: 'Harakatlanishni boshlash, manyovr qilish', ru: 'Начало движения, маневрирование' },
    group: 'maneuvers',
    source: { uz: 'YHQ 9-bob', ru: 'ПДД, гл. 9' },
  },
  lane_position: {
    title: { uz: 'Qatnov qismida transport vositalarining joylashuvi', ru: 'Расположение транспортных средств на проезжей части' },
    group: 'maneuvers',
    source: { uz: 'YHQ 10-bob', ru: 'ПДД, гл. 10' },
  },
  speed: { title: { uz: 'Harakatlanish tezligi', ru: 'Скорость движения' }, group: 'maneuvers', source: { uz: 'YHQ 11-bob', ru: 'ПДД, гл. 11' } },
  overtaking: { title: { uz: "Quvib o'tish", ru: 'Обгон' }, group: 'maneuvers', source: { uz: 'YHQ 12-bob', ru: 'ПДД, гл. 12' } },
  stopping_parking: {
    title: { uz: "To'xtash va to'xtab turish", ru: 'Остановка и стоянка' },
    group: 'maneuvers',
    source: { uz: 'YHQ 13-bob', ru: 'ПДД, гл. 13' },
  },

  pedestrian_crossings: {
    title: { uz: "Piyodalar o'tish joylari va bekatlar", ru: 'Пешеходные переходы и остановки' },
    group: 'special',
    source: { uz: 'YHQ 17-bob', ru: 'ПДД, гл. 17' },
  },
  railway_crossings: {
    title: { uz: "Temir yo'l kesishmalari", ru: 'Железнодорожные переезды' },
    group: 'special',
    source: { uz: 'YHQ 18-bob', ru: 'ПДД, гл. 18' },
  },
  motorways: {
    title: { uz: 'Avtomagistrallarda harakatlanish', ru: 'Движение по автомагистралям' },
    group: 'special',
    source: { uz: 'YHQ 19-bob', ru: 'ПДД, гл. 19' },
  },
  residential_areas: {
    title: { uz: 'Turar joy dahalarida harakatlanish', ru: 'Движение в жилых зонах' },
    group: 'special',
    source: { uz: 'YHQ 20-bob', ru: 'ПДД, гл. 20' },
  },
  slopes: {
    title: { uz: 'Tik balandlik va nishabliklarda harakatlanish', ru: 'Движение на крутых подъёмах и спусках' },
    group: 'special',
    source: { uz: 'YHQ 21-bob', ru: 'ПДД, гл. 21' },
  },
  route_vehicles: {
    title: { uz: "Yo'nalishli transport vositalarining imtiyozlari", ru: 'Приоритет маршрутных транспортных средств' },
    group: 'special',
    source: { uz: 'YHQ 22-bob', ru: 'ПДД, гл. 22' },
  },
  special_vehicles: {
    title: { uz: 'Maxsus transport vositalarining imtiyozlari', ru: 'Приоритет специальных транспортных средств' },
    group: 'special',
    source: { uz: 'YHQ 6-bob', ru: 'ПДД, гл. 6' },
  },
  lighting: {
    title: { uz: 'Tashqi yoritish asboblaridan foydalanish', ru: 'Пользование внешними световыми приборами' },
    group: 'special',
    source: { uz: 'YHQ 23-bob', ru: 'ПДД, гл. 23' },
  },

  general_rules: {
    title: { uz: 'Umumiy qoidalar va asosiy tushunchalar', ru: 'Общие положения и основные понятия' },
    group: 'general',
    source: { uz: 'YHQ 1-bob', ru: 'ПДД, гл. 1' },
  },
  driver_duties: {
    title: { uz: 'Haydovchilarning umumiy vazifalari', ru: 'Общие обязанности водителей' },
    group: 'general',
    source: { uz: 'YHQ 2-bob', ru: 'ПДД, гл. 2' },
  },
  accidents: {
    title: { uz: "Yo'l-transport hodisasida haydovchining majburiyatlari", ru: 'Обязанности водителя при дорожно-транспортном происшествии' },
    group: 'general',
    source: { uz: 'YHQ 3-bob', ru: 'ПДД, гл. 3' },
  },
  pedestrians: {
    title: { uz: 'Piyodalarning majburiyatlari', ru: 'Обязанности пешеходов' },
    group: 'general',
    source: { uz: 'YHQ 4-bob', ru: 'ПДД, гл. 4' },
  },
  passengers: {
    title: { uz: "Yo'lovchilarning majburiyatlari", ru: 'Обязанности пассажиров' },
    group: 'general',
    source: { uz: 'YHQ 5-bob', ru: 'ПДД, гл. 5' },
  },
  liability: {
    title: { uz: 'Haydovchining huquqiy javobgarligi', ru: 'Юридическая ответственность водителя' },
    group: 'general',
    source: { uz: "MJtK, Yo'l harakati to'g'risidagi qonun", ru: 'КоАО, Закон «О дорожном движении»' },
  },

  towing: {
    title: { uz: 'Mexanik transport vositalarini shatakka olish', ru: 'Буксировка механических транспортных средств' },
    group: 'transport',
    source: { uz: 'YHQ 24-bob', ru: 'ПДД, гл. 24' },
  },
  driving_training: {
    title: { uz: "Transport vositalarini boshqarishni o'rgatish", ru: 'Учебная езда' },
    group: 'transport',
    source: { uz: 'YHQ 25-bob', ru: 'ПДД, гл. 25' },
  },
  passenger_transport: { title: { uz: 'Odam tashish', ru: 'Перевозка людей' }, group: 'transport', source: { uz: 'YHQ 26-bob', ru: 'ПДД, гл. 26' } },
  cargo_transport: { title: { uz: 'Yuk tashish', ru: 'Перевозка грузов' }, group: 'transport', source: { uz: 'YHQ 27-bob', ru: 'ПДД, гл. 27' } },
  bicycles_mopeds: {
    title: { uz: "Velosiped, moped va aravalar, hayvonlarni haydab o'tish", ru: 'Велосипеды, мопеды, гужевые повозки и прогон животных' },
    group: 'transport',
    source: { uz: 'YHQ 28-bob', ru: 'ПДД, гл. 28' },
  },

  first_aid: { title: { uz: 'Birinchi tibbiy yordam', ru: 'Первая медицинская помощь' }, group: 'safety', source: { uz: '', ru: '' } },
  safe_driving: { title: { uz: 'Harakat xavfsizligi asoslari', ru: 'Основы безопасности движения' }, group: 'safety', source: { uz: '', ru: '' } },
  vehicle_faults: {
    title: { uz: 'Transport vositalaridan foydalanishni taqiqlovchi shartlar', ru: 'Неисправности, при которых эксплуатация запрещена' },
    group: 'safety',
    source: { uz: 'YHQ 3-ilova', ru: 'ПДД, прил. 3' },
  },
  registration_marks: {
    title: { uz: "Yo'lga chiqarish talablari va taniqli belgilar", ru: 'Допуск к эксплуатации и опознавательные знаки' },
    group: 'safety',
    source: { uz: 'YHQ 29-bob', ru: 'ПДД, гл. 29' },
  },
  danger_plates: { title: { uz: 'Xavflilik belgilari', ru: 'Знаки опасности' }, group: 'safety', source: { uz: 'YHQ 4-ilova', ru: 'ПДД, прил. 4' } },
};

// The road sign groups of GET /road-signs (Rules, appendix 1). The server
// names them in Uzbek in every locale.
const SIGN_GROUPS: Record<string, Bi> = {
  warning: { uz: 'Ogohlantiruvchi belgilar', ru: 'Предупреждающие знаки' },
  priority: { uz: 'Imtiyoz belgilari', ru: 'Знаки приоритета' },
  prohibitory: { uz: 'Taqiqlovchi belgilar', ru: 'Запрещающие знаки' },
  mandatory: { uz: 'Buyuruvchi belgilar', ru: 'Предписывающие знаки' },
  information: { uz: "Axborot-ko'rsatgich belgilari", ru: 'Информационно-указательные знаки' },
  service: { uz: 'Servis belgilari', ru: 'Знаки сервиса' },
  additional: { uz: "Qo'shimcha axborot belgilari", ru: 'Знаки дополнительной информации' },
};

export interface CategoryMeta {
  title: string;
  description: string;
  group: string;
  groupTitle: string;
  icon: LucideIcon;
  color: string;
}

export function categoryMeta(category: string, lang: Lang): CategoryMeta {
  const row = TOPICS[category];
  const group = TOPIC_GROUPS[row?.group ?? ''];
  return {
    title: pick(row?.title, lang) ?? category,
    description: pick(row?.source, lang) ?? '',
    group: row?.group ?? '',
    groupTitle: pick(group?.title, lang) ?? row?.group ?? '',
    icon: group?.icon ?? BookOpenText,
    color: group?.color ?? '#64748B',
  };
}

// A title the server sent (in Uzbek), shown in the learner's language: in
// Uzbek the server's own wording, in Russian ours, looked up by key. Unknown
// keys keep the server's text.
export function topicTitle(category: string, serverTitle: string | undefined, lang: Lang): string {
  const row = TOPICS[category];
  if (lang === 'uz') return serverTitle || row?.title.uz || category;
  if (lang === 'oz') return toCyrillic(serverTitle || row?.title.uz || category);
  return row?.title[lang] ?? (serverTitle || category);
}

export function topicSource(category: string, serverSource: string | undefined, lang: Lang): string {
  const row = TOPICS[category];
  if (lang === 'uz') return serverSource ?? row?.source.uz ?? '';
  if (lang === 'oz') return toCyrillic(serverSource ?? row?.source.uz ?? '');
  return row ? row.source[lang] : (serverSource ?? '');
}

export function groupTitle(key: string, serverTitle: string | undefined, lang: Lang): string {
  const meta = TOPIC_GROUPS[key];
  if (lang === 'uz') return serverTitle || meta?.title.uz || key;
  if (lang === 'oz') return toCyrillic(serverTitle || meta?.title.uz || key);
  return meta?.title[lang] ?? (serverTitle || key);
}

export function signGroupTitle(key: string, serverTitle: string, lang: Lang): string {
  if (lang === 'uz') return serverTitle;
  if (lang === 'oz') return toCyrillic(serverTitle);
  return SIGN_GROUPS[key]?.ru ?? serverTitle;
}
