import type { Question } from './index';

export type BattleKind = 'random' | 'friend' | 'replay' | 'solo';
export type BattleOutcome = 'win' | 'lose' | 'draw' | 'solo';
export type BattleLevel = 'bronze' | 'silver' | 'gold' | 'platinum';

// One player of a battle. The rival's marks come when it is over.
export interface BattleSide {
  // Empty for a guest.
  name: string;
  // A game played before, on playedAt; the player is not here.
  replay?: boolean;
  playedAt?: string;
  here: boolean;
  answered: number;
  finished: boolean;
  left?: boolean;
  // A character for each question: 1 right, 0 wrong, - out of time.
  marks?: string;
  right: number;
  timeMs?: number;
  outcome?: BattleOutcome;
  points: number;
}

export interface Battle {
  id: string;
  kind: BattleKind;
  status: 'waiting' | 'playing' | 'finished' | 'cancelled';
  total: number;
  me: BattleSide;
  rival?: BattleSide;
  // The battle the rival asks for after this one.
  rematch?: string;
  questions?: Question[];
  // By this page's own clock (performance.now): when the first question
  // opens, and when the learner's current one did.
  startsAt: number;
  openedAt: number;
}

export interface BattlePast {
  id: string;
  kind: BattleKind;
  finishedAt: string;
  rival: string;
  right: number;
  rivalRight: number;
  outcome: BattleOutcome;
  points: number;
}

export interface BattleHome {
  points: number;
  wins: number;
  battles: number;
  level: BattleLevel;
  // A battle still being played.
  current?: string;
  // This week; 0 without points.
  place: number;
  last?: BattlePast;
}

export interface BattleOffer {
  id: number;
  name: string;
  playedAt: string;
}

export interface BattleRank {
  place: number;
  name: string;
  points: number;
  level: BattleLevel;
  me?: boolean;
}

export interface BattleReviewItem {
  question: Question;
  // Empty when the time ran out.
  choice: string;
}
