import type { BattleLevel } from '@/types/battle';
import type { MessageKey } from '@/i18n';

// "Bellashuv", the live battle of two learners. The server keeps the time and
// the score; these are the same numbers for the screen.
export const ANSWER_MS = 30_000;
// How long the right answer stays before the next question.
export const REVEAL_MS = 1_300;
// How often the battle on the screen is asked about.
export const POLL_MS = 1_100;
// How long a rival is looked for.
export const SEARCH_MS = 15_000;

// The same id is the payload of the bot's link and the app's entry point.
export const BATTLE_PREFIX = 'duel_';
export const battleLink = (id: string) => `https://t.me/avtofast_bot?start=${id}`;

export const LEVELS: Record<BattleLevel, { title: MessageKey; color: string }> = {
  bronze: { title: 'battle.level.bronze', color: '#dfa071' },
  silver: { title: 'battle.level.silver', color: '#cbd5e1' },
  gold: { title: 'battle.level.gold', color: '#fbbf24' },
  platinum: { title: 'battle.level.platinum', color: '#7dd3fc' },
};

export const ME_COLOR = '#2563eb';
export const RIVAL_COLOR = '#ea8a0c';

const FACES = ['#7c3aed', '#0d9488', '#db2777', '#0891b2', '#ea8a0c', '#4f46e5', '#65a30d', '#c2410c'];
export const faceColor = (name: string) => FACES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % FACES.length];
