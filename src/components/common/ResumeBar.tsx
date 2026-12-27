'use client';

import React from 'react';
import { Play, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useT } from '@/i18n';
import { unfinishedTitle } from '@/lib/practice';
import { IconButton } from '@/components/ui/Button';
import { ProgressRing } from '@/components/ui/ProgressRing';

// The test left halfway, above the tab bar on every tab, like a player with a
// song on pause: a tap goes on with it, the cross ends it.
export function ResumeBar() {
  const { unfinished, resumeTest, finishTest } = useApp();
  const { t, lang } = useT();
  const test = unfinished?.test;
  if (!test) return null;

  const name = unfinishedTitle(test, t, lang);
  const done = `${test.answeredCount}/${test.totalQuestions}`;

  return (
    <div className="resume-bar fixed inset-x-0 z-30 flex justify-center px-2.5 pointer-events-none">
      <div role="group" aria-label={t('resume.aria')} className="w-full max-w-md flex items-center gap-1 pr-1 rounded-card bg-surface border border-line shadow-float pointer-events-auto animate-rise-in">
        <button
          type="button"
          onClick={resumeTest}
          aria-label={`${t('common.continue')}: ${name}, ${done}`}
          className="flex-1 min-w-0 flex items-center gap-3 pl-3 py-2 rounded-card text-left pressable focus-ring cursor-pointer"
        >
          <ProgressRing
            progress={(test.answeredCount / test.totalQuestions) * 100}
            size={46}
            strokeWidth={4.5}
            label={done}
            textClassName="text-[12px] font-semibold tracking-[-0.3px]"
          />
          <span className="flex-1 min-w-0">
            <span className="block text-[16px] leading-[21px] font-semibold text-ink truncate">{t('common.continue')}</span>
            <span className="block type-caption text-muted tnum truncate">{name}</span>
          </span>
          <span className="shrink-0 w-11 h-11 rounded-full bg-brand text-white flex items-center justify-center">
            <Play className="w-[18px] h-[18px] fill-current translate-x-px" />
          </span>
        </button>
        <IconButton label={t('resume.finish')} onClick={finishTest} className="!text-muted">
          <X className="w-5 h-5" />
        </IconButton>
      </div>
    </div>
  );
}
