import type { MessageKey } from '@/i18n';

// The help page: ready answers by section. Each entry `x` has its question in
// `help.x.q` and its answer in `help.x.a`.
export const HELP = [
  { title: 'help.pay', entries: ['buy', 'waiting', 'premium', 'free', 'ends'] },
  { title: 'help.results', entries: ['saved', 'readiness', 'strong', 'phone'] },
  { title: 'help.study', entries: ['start', 'mistakes', 'halfway', 'bookmark', 'wrong'] },
  { title: 'help.exam', entries: ['official', 'mock', 'ready'] },
  { title: 'help.account', entries: ['browser', 'guest', 'language', 'reminder'] },
] as const satisfies readonly { title: MessageKey; entries: readonly string[] }[];

export type HelpEntry = (typeof HELP)[number]['entries'][number];

// The bot takes the question, passes it to the team and brings the answer.
export const SUPPORT_URL = 'https://t.me/avtofast_bot?start=help';
