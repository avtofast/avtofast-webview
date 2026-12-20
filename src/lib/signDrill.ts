import type { RoadSignGroup } from '@/types';

// Sign drill: learning the road signs by recall, scheduled with a Leitner
// system. Each sign sits in a box; a right answer moves it up a box and
// pushes its next review further out, a wrong one sends it back to box 1 so
// it returns in the very next session. Progress is kept on the device — the
// signs are reference data, and the server's own mistake review covers the
// exam questions.

export interface DrillCard {
  key: string;
  code: string;
  title: string;
  imageUrl: string;
  group: string;
  groupTitle: string;
  description: string[];
}

export interface CardProgress {
  box: number;
  due: string; // YYYY-MM-DD, local
  seen: number;
  right: number;
}

export type DrillProgress = Record<string, CardProgress>;

// Days until the next review after reaching each box.
const INTERVALS = [0, 1, 3, 7, 14, 30];
export const MAX_BOX = INTERVALS.length - 1;
// A sign counts as learned once it has survived a week-long gap.
export const MASTERED_BOX = 4;
export const SESSION_SIZE = 10;

const STORAGE_KEY = 'avtofast_sign_drill_v1';

export function today(): string {
  return dayString(new Date());
}

function dayString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dayString(d);
}

// Given the cards, progress kept under the old key (number and Uzbek name)
// moves to the language-free one, once.
export function loadProgress(cards?: DrillCard[]): DrillProgress {
  if (typeof window === 'undefined') return {};
  let progress: DrillProgress;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    progress = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
  if (cards) {
    let moved = false;
    for (const c of cards) {
      const legacy = `${c.code}|${c.title}`;
      if (!progress[c.key] && progress[legacy]) {
        progress = { ...progress, [c.key]: progress[legacy] };
        delete progress[legacy];
        moved = true;
      }
    }
    if (moved) saveProgress(progress);
  }
  return progress;
}

export function saveProgress(p: DrillProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // storage full or unavailable: the session still works, it just is not kept
  }
}

// Every sign that can be drilled: it needs a number and a picture. The same
// number can appear twice in the reference (variants of one sign); number
// and picture together keep them apart, in every language (names change
// with the language, pictures do not).
export function drillCards(groups: RoadSignGroup[]): DrillCard[] {
  const seen = new Set<string>();
  const out: DrillCard[] = [];
  for (const g of groups) {
    for (const s of g.signs) {
      if (!s.code || !s.imageUrl) continue;
      const key = `${s.code}|${s.imageUrl}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, code: s.code, title: s.title, imageUrl: s.imageUrl, group: g.key, groupTitle: g.title, description: s.description });
    }
  }
  return out;
}

export function isDue(p: CardProgress | undefined, on = today()): boolean {
  return Boolean(p) && p!.due <= on;
}

export interface DrillStats {
  total: number;
  learned: number;
  due: number;
  fresh: number;
}

export function drillStats(cards: DrillCard[], progress: DrillProgress): DrillStats {
  const on = today();
  let learned = 0;
  let due = 0;
  let fresh = 0;
  for (const c of cards) {
    const p = progress[c.key];
    if (!p) fresh++;
    else {
      if (p.box >= MASTERED_BOX) learned++;
      if (isDue(p, on)) due++;
    }
  }
  return { total: cards.length, learned, due, fresh };
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// What one session drills: signs due for review first (oldest first), then
// new signs in the order of the Rules, a few at a time. When nothing is due
// and everything has been seen, the least-known signs are reviewed early.
export function buildSession(cards: DrillCard[], progress: DrillProgress, group?: string, size = SESSION_SIZE): DrillCard[] {
  const pool = group ? cards.filter((c) => c.group === group) : cards;
  const on = today();
  const due = pool
    .filter((c) => isDue(progress[c.key], on))
    .sort((a, b) => progress[a.key].due.localeCompare(progress[b.key].due) || progress[a.key].box - progress[b.key].box);
  const fresh = pool.filter((c) => !progress[c.key]);
  let picked = [...due.slice(0, size), ...fresh.slice(0, Math.max(0, size - due.length))];
  if (picked.length < size) {
    const rest = pool
      .filter((c) => !picked.includes(c))
      .sort((a, b) => (progress[a.key]?.box ?? 0) - (progress[b.key]?.box ?? 0));
    picked = [...picked, ...rest.slice(0, size - picked.length)];
  }
  return shuffle(picked);
}

// Four names to choose from: the right one and three from the same group
// where possible, so the choice tests the sign rather than its category.
export function optionsFor(card: DrillCard, cards: DrillCard[], n = 4): string[] {
  const titles = new Set([card.title]);
  const same = shuffle(cards.filter((c) => c.group === card.group && c.title !== card.title));
  const other = shuffle(cards.filter((c) => c.group !== card.group && c.title !== card.title));
  for (const c of [...same, ...other]) {
    if (titles.size >= n) break;
    titles.add(c.title);
  }
  return shuffle([...titles]);
}

export function grade(progress: DrillProgress, key: string, correct: boolean): DrillProgress {
  const prev = progress[key];
  const box = correct ? Math.min((prev?.box ?? 0) + 1, MAX_BOX) : 1;
  const next: CardProgress = {
    box,
    // A miss is due again today, so the next session brings it back.
    due: correct ? addDays(INTERVALS[box]) : today(),
    seen: (prev?.seen ?? 0) + 1,
    right: (prev?.right ?? 0) + (correct ? 1 : 0),
  };
  return { ...progress, [key]: next };
}
