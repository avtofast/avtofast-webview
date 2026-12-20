'use client';

import React, { useEffect, useState } from 'react';
import { CalendarCheck, Check, FileCheck, ListChecks, Target } from 'lucide-react';
import type { Dashboard, TopicSummary } from '@/types';
import { Card, IconTile, ProgressBar, Segmented, Skeleton } from '@/components/ui/Surface';
import { formatDayMonth, useT } from '@/i18n';
import { DAILY, DAILY_KEY } from '@/lib/goal';

// How long the work still ahead takes, in minutes. A 20-question test is
// about 30 seconds a question plus reading the explanations of the misses;
// a due mistake is one question re-answered; a mock exam is the real exam's
// 25 minutes. These are estimates and the card says so.
const MINUTES_PER_TEST = 12;
const MINUTES_PER_MISTAKE = 0.75;
const MINUTES_PER_MOCK = 25;
// Finishing the syllabus is not the finish line: passing the exam format a
// few times in a row is what shows the learner is ready.
const MOCKS_TO_BE_READY = 3;

const DAILY_OPTIONS = DAILY.map((d) => Number(d.id));

interface ReadinessPlanProps {
  dashboard: Dashboard | null;
  topics: TopicSummary[] | null;
}

// The learner's road to exam day: what is left, in the order the app will
// walk them through it, and when they reach the end at the pace they choose.
export function ReadinessPlan({ dashboard, topics }: ReadinessPlanProps) {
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

  if (!dashboard || !topics) {
    return <Skeleton className="h-72" />;
  }

  const studied = topics.filter((t) => t.questionCount > 0);
  const totalTests = studied.reduce((s, t) => s + t.testCount, 0);
  const doneTests = studied.reduce((s, t) => s + t.completedTests, 0);
  const totalQuestions = studied.reduce((s, t) => s + t.questionCount, 0);
  const testsLeft = Math.max(0, totalTests - doneTests);
  const mocksDone = Math.min(dashboard.completedMockExams, MOCKS_TO_BE_READY);
  const mocksLeft = MOCKS_TO_BE_READY - mocksDone;

  const minutesLeft =
    testsLeft * MINUTES_PER_TEST + dashboard.dueMistakeCount * MINUTES_PER_MISTAKE + mocksLeft * MINUTES_PER_MOCK;
  const daysLeft = Math.ceil(minutesLeft / daily);
  const readyOn = new Date();
  readyOn.setDate(readyOn.getDate() + daysLeft);
  const hoursLeft = Math.round(minutesLeft / 6) / 10;

  const steps = [
    {
      icon: ListChecks,
      title: t('plan.stepTests'),
      detail: `${t('unit.qTa', { n: totalQuestions })} · ${t('unit.testsFraction', { done: doneTests, total: totalTests })}`,
      done: totalTests > 0 && testsLeft === 0,
      progress: totalTests > 0 ? doneTests / totalTests : 0,
    },
    {
      icon: Target,
      title: t('profile.mistakes'),
      detail: dashboard.dueMistakeCount > 0 ? t('plan.mistakesWaiting', { n: dashboard.dueMistakeCount }) : t('plan.mistakesNone'),
      done: dashboard.dueMistakeCount === 0 && doneTests > 0,
      progress: dashboard.dueMistakeCount === 0 && doneTests > 0 ? 1 : 0,
    },
    {
      icon: FileCheck,
      title: t('plan.mocks', { n: MOCKS_TO_BE_READY }),
      detail: t('plan.mocksDone', { done: mocksDone, n: MOCKS_TO_BE_READY }),
      done: mocksLeft === 0,
      progress: mocksDone / MOCKS_TO_BE_READY,
    },
  ];

  return (
    <Card as="section" className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <IconTile icon={CalendarCheck} color="#2563EB" size={44} />
          <div>
            <span className="type-label text-muted">{t('plan.label')}</span>
            {minutesLeft === 0 ? (
              <h3 className="type-h2 text-ink mt-1">{t('plan.ready')}</h3>
            ) : (
              <>
                <h3 className="type-h2 text-ink mt-1">{rich('plan.days', { n: <span className="tnum">{daysLeft}</span> }, daysLeft)}</h3>
                <p className="type-caption text-muted mt-0.5">
                  {t('plan.until', { date: formatDayMonth(readyOn, lang), hours: lang === 'ru' ? String(hoursLeft).replace('.', ',') : hoursLeft })}
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:flex-col sm:items-end">
          <span className="type-label text-muted">{t('plan.perDay')}</span>
          <Segmented
            label={t('goal.dailyAria')}
            value={String(daily)}
            onChange={(v) => choose(Number(v))}
            options={DAILY.map((d) => ({ id: d.id, label: t(`goal.daily.${d.id}`) }))}
          />
        </div>
      </div>

      <ol className="flex flex-col">
        {steps.map((step, i) => {
          const Icon = step.icon;
          const last = i === steps.length - 1;
          return (
            <li key={step.title} className="flex gap-3.5">
              {/* A connected timeline: done steps fill in green. */}
              <div className="flex flex-col items-center">
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-[13px] font-semibold tnum ${
                    step.done ? 'bg-success text-white' : 'bg-surface-2 text-body'
                  }`}
                >
                  {step.done ? <Check className="w-4 h-4" strokeWidth={3} /> : i + 1}
                </span>
                {!last && <span className={`w-0.5 flex-1 my-1 rounded-full ${step.done ? 'bg-success-line' : 'bg-line'}`} />}
              </div>
              <div className={`flex-1 min-w-0 ${last ? '' : 'pb-5'}`}>
                <div className="flex items-center gap-1.5 type-title text-ink pt-1">
                  <Icon className="w-4 h-4 text-muted shrink-0" />
                  <span className="truncate">{step.title}</span>
                </div>
                <div className="type-caption text-muted mt-0.5">{step.detail}</div>
                <ProgressBar value={Math.round(step.progress * 100)} tone={step.done ? 'success' : 'brand'} size="sm" className="mt-2" />
              </div>
            </li>
          );
        })}
      </ol>

      <p className="text-[12px] leading-4 text-faint">
        {t('plan.footnote', { test: MINUTES_PER_TEST, mock: MINUTES_PER_MOCK })}
      </p>
    </Card>
  );
}
