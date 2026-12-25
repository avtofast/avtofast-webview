import { api } from '@/services/api';

// The learner's goal: when the exam is and how much time a day. Asked once —
// in the browser onboarding before sign-in, or by the placement test — and
// kept on the device, so the placement test does not ask again. The time a day
// lives on the server as questions (dashboard.dailyGoal.target).

// When the exam is, as days from today.
export const EXAM_WHEN = [
  { id: '7', days: 7 },
  { id: '21', days: 21 },
  { id: '45', days: 45 },
  { id: '75', days: 75 },
] as const;

// Minutes a day → questions a day (a question with its explanation ≈ 45 s).
export const DAILY = [
  { id: '15', questions: 20 },
  { id: '30', questions: 40 },
  { id: '60', questions: 80 },
] as const;

export type ExamWhenId = (typeof EXAM_WHEN)[number]['id'];
export type DailyId = (typeof DAILY)[number]['id'];

export const DEFAULT_WHEN: ExamWhenId = '21';
export const DEFAULT_DAILY: DailyId = '15';

// Where the readiness plan once kept the time a day, on the device only.
const OLD_DAILY_KEY = 'avtofast_daily_minutes';
const GOAL_KEY = 'avtofast_goal';

// About how many minutes that many questions take.
export const studyMinutes = (questions: number) => Math.max(1, Math.round(questions * 0.75));

// The offered time closest to a goal in questions.
export function dailyFor(questions: number): DailyId {
  return DAILY.reduce((best, d) => (Math.abs(d.questions - questions) < Math.abs(best.questions - questions) ? d : best)).id;
}

export interface Goal {
  when: ExamWhenId;
  daily: DailyId;
  // Whether the server has it (PUT /me/onboarding). A goal chosen before
  // sign-in waits here until there is an account to save it to.
  saved: boolean;
}

export function isoDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function readGoal(): Goal | null {
  if (typeof window === 'undefined') return null;
  try {
    const g = JSON.parse(localStorage.getItem(GOAL_KEY) ?? 'null');
    if (g && EXAM_WHEN.some((w) => w.id === g.when) && DAILY.some((d) => d.id === g.daily)) {
      return { when: g.when, daily: g.daily, saved: Boolean(g.saved) };
    }
  } catch {
    // unreadable: as if never asked
  }
  return null;
}

export function writeGoal(goal: Goal) {
  try {
    localStorage.setItem(GOAL_KEY, JSON.stringify(goal));
  } catch {
    // storage unavailable: the goal lasts for this page load
  }
}

// The choice left on the device by an earlier version, given once.
export function takeDeviceDaily(): DailyId | null {
  try {
    const old = localStorage.getItem(OLD_DAILY_KEY);
    localStorage.removeItem(OLD_DAILY_KEY);
    return DAILY.find((d) => d.id === old)?.id ?? null;
  } catch {
    return null;
  }
}

// Another time a day, chosen after the goal was: a goal still waiting to be
// saved must not bring the old one back.
export function keepDaily(daily: DailyId) {
  const goal = readGoal();
  if (goal) writeGoal({ ...goal, daily });
}

// Sends the goal to the server. Resolves once saved; a failure leaves the goal
// pending for next time.
export async function saveGoal(goal: Pick<Goal, 'when' | 'daily'>): Promise<void> {
  const exam = EXAM_WHEN.find((w) => w.id === goal.when)!;
  const daily = DAILY.find((d) => d.id === goal.daily)!;
  writeGoal({ ...goal, saved: false });
  await api.saveOnboarding(isoDate(exam.days), daily.questions);
  writeGoal({ ...goal, saved: true });
}

// Right after sign-in: a goal chosen during onboarding goes to the new
// account.
export function flushPendingGoal() {
  const goal = readGoal();
  if (!goal || goal.saved) return;
  saveGoal(goal).catch((err) => console.warn('onboarding goal not saved', err));
}
