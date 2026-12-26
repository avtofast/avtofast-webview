'use client';

import React from 'react';
import { useT } from '@/i18n';
import { DAILY, EXAM_WHEN, type DailyId, type ExamWhenId } from '@/lib/goal';
import { Card, Segmented } from '@/components/ui/Surface';

export const CHOICE_ON = 'bg-brand-tint text-brand-text shadow-[inset_0_0_0_2px_#2563EB]';
export const CHOICE_OFF = 'bg-surface-2 text-ink';

export function WhenPicker({ when, onWhen }: { when: ExamWhenId; onWhen: (id: ExamWhenId) => void }) {
  const { t } = useT();
  return (
    <div className="grid grid-cols-2 gap-2">
      {EXAM_WHEN.map((w) => (
        <button
          key={w.id}
          type="button"
          onClick={() => onWhen(w.id)}
          aria-pressed={when === w.id}
          className={`min-h-12 px-2 py-2 rounded-btn text-[15px] leading-tight font-semibold pressable focus-ring cursor-pointer ${when === w.id ? CHOICE_ON : CHOICE_OFF}`}
        >
          {t(`goal.when.${w.id}`)}
        </button>
      ))}
    </div>
  );
}

// The two goal questions — when is the exam, how much time a day — shared by
// the browser onboarding and the placement test.
export function GoalPicker({
  when,
  daily,
  onWhen,
  onDaily,
}: {
  when: ExamWhenId;
  daily: DailyId;
  onWhen: (id: ExamWhenId) => void;
  onDaily: (id: DailyId) => void;
}) {
  const { t } = useT();
  return (
    <>
      <Card className="flex flex-col gap-3">
        <span className="type-label text-muted">{t('goal.whenLabel')}</span>
        <WhenPicker when={when} onWhen={onWhen} />
      </Card>
      <Card className="flex flex-col gap-3">
        <span className="type-label text-muted">{t('goal.dailyLabel')}</span>
        <Segmented
          label={t('goal.dailyAria')}
          value={daily}
          onChange={onDaily}
          className="self-stretch"
          options={DAILY.map((d) => ({ id: d.id, label: t(`goal.daily.${d.id}`) }))}
        />
        <p className="type-caption text-muted tnum">{t('goal.perDay', { n: DAILY.find((d) => d.id === daily)!.questions })}</p>
      </Card>
    </>
  );
}
