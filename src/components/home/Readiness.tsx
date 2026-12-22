'use client';

import React, { useEffect, useState } from 'react';
import { CalendarCheck, Check, ChevronRight, CircleCheck, FileCheck, ListChecks, Target } from 'lucide-react';
import type { Dashboard, LearningProfile, TopicSummary } from '@/types';
import { Badge, Card, ProgressBar, Segmented, Skeleton, type Tone } from '@/components/ui/Surface';
import { passVerdict, READY_AT } from '@/components/learning/MasteryMap';
import { formatDayMonth, useT, type TFunction } from '@/i18n';
import { DAILY, DAILY_KEY } from '@/lib/goal';

// How long the work still ahead takes, in minutes. A 20-question test is
// about 30 seconds a question plus reading the explanations of the misses;
// a due mistake is one question re-answered; a mock exam is the real exam's
// 25 minutes. These are estimates and the card says so ("Taxminan").
const MINUTES_PER_TEST = 12;
const MINUTES_PER_MISTAKE = 0.75;
const MINUTES_PER_MOCK = 25;
// Finishing the syllabus is not the finish line: sitting the exam format a
// few times is what shows the learner is ready.
const MOCKS_TO_BE_READY = 3;

const DAILY_OPTIONS = DAILY.map((d) => Number(d.id));

// The number at the very top of home: how likely a pass is today, and how far
// that is from ready. The only readiness number on the screen.
export function ReadinessSummary({ dashboard, learning, className = '' }: { dashboard: Dashboard | null; learning: LearningProfile | null; className?: string }) {
  const { t } = useT();
  if (!dashboard) return <Skeleton className={`h-44 ${className}`} />;

  // The chance of passing once it is known; until then the server's plain
  // progress score, under its own name.
  const pass = learning?.passProbability ?? null;
  const pct = pass !== null ? Math.round(pass * 100) : dashboard.readinessScore;
  const verdict = pass !== null ? passVerdict(pass, t) : null;
  const badge = verdict ?? scoreBadge(pct, t);
  const goal = Math.round(READY_AT * 100);

  return (
    <Card as="section" className={`flex flex-col gap-3 ${className}`} aria-label={t('ready.title')}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="type-title text-ink">{t('ready.title')}</h2>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>
      <div className="flex items-end gap-3">
        <div className="type-number text-ink">
          {pct}
          <span className="text-[32px] text-muted tracking-[-0.02em]">%</span>
        </div>
        <div className="type-caption text-muted pb-1 min-w-0">{pass !== null ? t('ready.chance') : t('ready.score')}</div>
      </div>
      {pass !== null ? (
        <GoalTrack value={pct} goal={goal} label={t('ready.goal', { n: goal })} />
      ) : (
        <ProgressBar value={pct} tone={badge.tone === 'success' ? 'success' : 'brand'} />
      )}
    </Card>
  );
}

interface ReadinessPlanProps {
  dashboard: Dashboard | null;
  topics: TopicSummary[] | null;
  learning: LearningProfile | null;
  onTopics: () => void;
  onMistakes: () => void;
  onExam: () => void;
  className?: string;
}

// What moves that number: three things, each a tap away, and the day they are
// done at the learner's pace.
export function ReadinessPlan({ dashboard, topics, learning, onTopics, onMistakes, onExam, className = '' }: ReadinessPlanProps) {
  const { t, rich, lang } = useT();
  const [daily, setDaily] = useState<number>(30);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(DAILY_KEY));
      // Read after mount: the server render has no storage.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (DAILY_OPTIONS.includes(saved)) setDaily(saved);
    } catch {
      // storage unavailable: keep the default
    }
  }, []);

  const choose = (minutes: number) => {
    setDaily(minutes);
    try {
      localStorage.setItem(DAILY_KEY, String(minutes));
    } catch {
      // ignore
    }
  };

  if (!dashboard || !topics) return <Skeleton className={`h-72 ${className}`} />;

  const pass = learning?.passProbability ?? null;
  const verdict = pass !== null ? passVerdict(pass, t) : null;

  const studied = topics.filter((x) => x.questionCount > 0);
  const totalTests = studied.reduce((s, x) => s + x.testCount, 0);
  const doneTests = studied.reduce((s, x) => s + x.completedTests, 0);
  const testsLeft = Math.max(0, totalTests - doneTests);
  const due = dashboard.dueMistakeCount;
  const mocksDone = Math.min(dashboard.completedMockExams, MOCKS_TO_BE_READY);
  const mocksLeft = MOCKS_TO_BE_READY - mocksDone;

  const minutesLeft = testsLeft * MINUTES_PER_TEST + due * MINUTES_PER_MISTAKE + mocksLeft * MINUTES_PER_MOCK;
  const daysLeft = Math.ceil(minutesLeft / daily);
  const readyOn = new Date();
  readyOn.setDate(readyOn.getDate() + daysLeft);
  const hoursLeft = Math.max(1, Math.round(minutesLeft / 60));
  // Everything done but the chance still low: the plan is finished, the
  // learner is not — never call that "ready".
  const ready = pass === null || pass >= READY_AT;

  return (
    <Card as="section" className={`flex flex-col gap-4 ${className}`} aria-label={t('ready.planTitle')}>
      <div>
        <h2 className="type-title text-ink">{t('ready.planTitle')}</h2>
        {verdict && <p className="type-caption text-muted mt-1">{verdict.text}</p>}
      </div>

      <ul className="flex flex-col border-y border-line divide-y divide-line -mx-4 sm:-mx-5">
        <Factor
          icon={ListChecks}
          title={t('ready.tests')}
          value={`${doneTests}/${totalTests}`}
          progress={totalTests > 0 ? doneTests / totalTests : 0}
          done={totalTests > 0 && testsLeft === 0}
          onClick={onTopics}
        />
        <Factor
          icon={Target}
          title={t('ready.mistakes')}
          value={due > 0 ? t('ready.mistakesDue', { n: due }) : t('home.qa.none')}
          tone={due > 0 ? 'text-danger-text' : undefined}
          done={due === 0 && doneTests > 0}
          onClick={onMistakes}
        />
        <Factor
          icon={FileCheck}
          title={t('ready.mocks')}
          value={`${mocksDone}/${MOCKS_TO_BE_READY}`}
          progress={mocksDone / MOCKS_TO_BE_READY}
          done={mocksLeft === 0}
          onClick={onExam}
        />
      </ul>

      {minutesLeft === 0 ? (
        <div className="flex items-center gap-2.5">
          <CircleCheck className={`w-5 h-5 shrink-0 ${ready ? 'text-success-text' : 'text-muted'}`} />
          <span className="type-title text-ink">{ready ? t('plan.ready') : t('ready.planDone')}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <CalendarCheck className="w-5 h-5 text-muted shrink-0 mt-px" />
            <div className="min-w-0">
              <div className="type-title text-ink">{rich('ready.planDays', { n: <span className="tnum">{daysLeft}</span> }, daysLeft)}</div>
              <div className="type-caption text-muted tnum">{t('plan.until', { date: formatDayMonth(readyOn, lang), hours: hoursLeft })}</div>
            </div>
          </div>
          <Segmented
            label={t('goal.dailyAria')}
            className="w-full"
            value={String(daily)}
            onChange={(v) => choose(Number(v))}
            options={DAILY.map((d) => ({ id: d.id, label: t(`goal.daily.${d.id}`) }))}
          />
        </div>
      )}
    </Card>
  );
}

function scoreBadge(score: number, t: TFunction): { tone: Tone; label: string } {
  if (score >= 90) return { tone: 'success', label: t('level.ready') };
  if (score >= 70) return { tone: 'brand', label: t('level.good') };
  if (score >= 40) return { tone: 'warning', label: t('level.fair') };
  return { tone: 'neutral', label: t('level.beginner') };
}

// The score on its way to "ready": a bar with the goal marked on it, so 30%
// reads as a distance and not just a low number.
function GoalTrack({ value, goal, label }: { value: number; goal: number; label: string }) {
  return (
    <div>
      <div className="relative">
        <ProgressBar value={value} tone={value >= goal ? 'success' : 'brand'} />
        <span className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-ink" style={{ left: `${goal}%` }} aria-hidden />
      </div>
      <div className="relative h-4 mt-1.5">
        <span className="absolute -translate-x-1/2 whitespace-nowrap text-[12px] leading-4 font-medium text-muted tnum" style={{ left: `${goal}%` }}>
          {label}
        </span>
      </div>
    </div>
  );
}

// One thing the readiness depends on. The whole row is the way to work on it.
function Factor({
  icon: Icon,
  title,
  value,
  progress,
  tone,
  done,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  value: string;
  progress?: number;
  tone?: string;
  done: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button type="button" onClick={onClick} className="w-full min-h-12 px-4 sm:px-5 py-2 flex items-center gap-3 text-left hover:bg-surface-2/60 active:bg-surface-2 cursor-pointer focus-ring">
        <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${done ? 'bg-success text-white' : 'bg-surface-2 text-body'}`}>
          {done ? <Check className="w-4 h-4" strokeWidth={3} /> : <Icon className="w-4 h-4" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-[15px] leading-5 font-medium text-ink truncate">{title}</span>
            <span className={`type-caption font-semibold tnum shrink-0 ${tone ?? 'text-muted'}`}>{value}</span>
          </span>
          {progress !== undefined && !done && <ProgressBar value={Math.round(progress * 100)} size="sm" className="mt-1.5" />}
        </span>
        <ChevronRight className="w-4 h-4 text-faint shrink-0" />
      </button>
    </li>
  );
}
