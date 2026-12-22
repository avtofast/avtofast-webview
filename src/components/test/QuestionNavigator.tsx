'use client';

import React, { useEffect, useRef } from 'react';
import { useT } from '@/i18n';

export type NavCellState = 'empty' | 'answered' | 'correct' | 'wrong';

interface QuestionNavigatorProps {
  states: NavCellState[];
  current: number;
  onJump: (index: number) => void;
}

const cellStyles: Record<NavCellState, string> = {
  empty: 'bg-surface-2 text-body',
  answered: 'bg-brand-tint text-brand-text',
  correct: 'bg-success-tint text-success-text',
  wrong: 'bg-danger-tint text-danger-text',
};

// The row of question numbers under the header. It scrolls itself so the
// current question is always in view — with twenty cells on a phone, the
// later ones are otherwise off-screen exactly when they matter.
export function QuestionNavigator({ states, current, onJump }: QuestionNavigatorProps) {
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { t } = useT();

  useEffect(() => {
    cellRefs.current[current]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [current]);

  return (
    <div className="flex items-center overflow-x-auto no-scrollbar -mx-[3px] md:py-0.5" role="navigation" aria-label={t('nav.questionsAria')}>
      {states.map((state, idx) => (
        <button
          key={idx}
          ref={(el) => {
            cellRefs.current[idx] = el;
          }}
          type="button"
          onClick={() => onJump(idx)}
          aria-label={t('common.questionN', { n: idx + 1 })}
          aria-current={idx === current ? 'step' : undefined}
          className="h-10 px-[3px] shrink-0 flex items-center cursor-pointer select-none rounded-[10px] focus-ring"
        >
          <span
            className={`w-9 h-8 rounded-[10px] text-[13px] font-semibold tnum flex items-center justify-center transition-all ${cellStyles[state]} ${
              idx === current ? 'shadow-[inset_0_0_0_2px_#2563EB]' : ''
            }`}
          >
            {idx + 1}
          </span>
        </button>
      ))}
    </div>
  );
}
