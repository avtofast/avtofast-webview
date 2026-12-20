'use client';

import React, { useEffect, useState } from 'react';
import { CalendarCheck, Check, FileCheck, ListChecks, Target } from 'lucide-react';
import type { Dashboard, TopicSummary } from '@/types';
import { Card, IconTile, ProgressBar, Segmented, Skeleton } from '@/components/ui/Surface';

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

const DAILY_OPTIONS = [15, 30, 60] as const;
const DAILY_KEY = 'avtofast_daily_minutes';

function formatDate(date: Date): string {
  const months = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  return `${date.getDate()}-${months[date.getMonth()]}`;
}

interface ReadinessPlanProps {
  dashboard: Dashboard | null;
  topics: TopicSummary[] | null;
}

// The learner's road to exam day: what is left, in the order the app will
// walk them through it, and when they reach the end at the pace they choose.
export function ReadinessPlan({ dashboard, topics }: ReadinessPlanProps) {
  const [daily, setDaily] = useState<number>(30);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(DAILY_KEY));
      // Read after mount: the server render has no storage.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (DAILY_OPTIONS.includes(saved as (typeof DAILY_OPTIONS)[number])) setDaily(saved);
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
      title: 'Barcha mavzular bo\'yicha testlar',
      detail: `${totalQuestions} ta savol · ${doneTests}/${totalTests} test`,
      done: totalTests > 0 && testsLeft === 0,
      progress: totalTests > 0 ? doneTests / totalTests : 0,
    },
    {
      icon: Target,
      title: 'Xatolarni takrorlash',
      detail:
        dashboard.dueMistakeCount > 0
          ? `${dashboard.dueMistakeCount} ta savol takrorlashni kutmoqda`
          : "Xato qilingan savollar keyingi kuni shu yerga qaytadi",
      done: dashboard.dueMistakeCount === 0 && doneTests > 0,
      progress: dashboard.dueMistakeCount === 0 && doneTests > 0 ? 1 : 0,
    },
    {
      icon: FileCheck,
      title: `${MOCKS_TO_BE_READY} ta imtihon sinovi`,
      detail: `${mocksDone}/${MOCKS_TO_BE_READY} topshirildi`,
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
            <span className="type-label text-muted">Tayyorgarlik rejasi</span>
            {minutesLeft === 0 ? (
              <h3 className="type-h2 text-ink mt-1">Imtihonga tayyorsiz!</h3>
            ) : (
              <>
                <h3 className="type-h2 text-ink mt-1">
                  Taxminan <span className="tnum">{daysLeft}</span> kunda tayyor
                </h3>
                <p className="type-caption text-muted mt-0.5">
                  {formatDate(readyOn)} gacha · jami ~{hoursLeft} soat mashg&apos;ulot
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:flex-col sm:items-end">
          <span className="type-label text-muted">Kuniga</span>
          <Segmented
            label="Kunlik vaqt"
            value={String(daily)}
            onChange={(v) => choose(Number(v))}
            options={DAILY_OPTIONS.map((m) => ({ id: String(m), label: m === 60 ? '1 soat' : `${m} daq` }))}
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
        Taxminiy hisob: bitta test ~{MINUTES_PER_TEST} daqiqa, imtihon sinovi {MINUTES_PER_MOCK} daqiqa. Har bir ishlangan test bilan reja yangilanadi.
      </p>
    </Card>
  );
}
