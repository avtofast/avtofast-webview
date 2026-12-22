'use client';

import React from 'react';
import { Check, X } from 'lucide-react';

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dimmed';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

interface OptionButtonProps {
  index: number;
  text: string;
  state: OptionState;
  disabled?: boolean;
  onClick: () => void;
}

// White row on a 1px hairline; the state shows as a 2px inner ring so the
// layout never shifts. Blue only means "your pick" — right and wrong are
// green and red, never the brand colour (Wise).
const containerStyles: Record<OptionState, string> = {
  idle: 'bg-surface text-ink shadow-card enabled:hover:shadow-[0_0_0_1.5px_var(--line-strong)]',
  selected: 'bg-brand-tint text-ink shadow-[inset_0_0_0_2px_#2563EB]',
  correct: 'bg-success-tint text-ink shadow-[inset_0_0_0_2px_var(--success-line)] animate-pop',
  wrong: 'bg-danger-tint text-ink shadow-[inset_0_0_0_2px_var(--danger-line)] animate-shake',
  dimmed: 'bg-surface text-muted shadow-card opacity-70',
};

const badgeStyles: Record<OptionState, string> = {
  idle: 'bg-surface-2 text-body',
  selected: 'bg-brand text-white',
  correct: 'bg-success text-white',
  wrong: 'bg-danger text-white',
  dimmed: 'bg-surface-2 text-faint',
};

export function OptionButton({ index, text, state, disabled, onClick }: OptionButtonProps) {
  const letter = LETTERS[index] ?? String(index + 1);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={state === 'selected'}
      aria-keyshortcuts={String(index + 1)}
      className={`w-full min-h-[var(--opt-min,56px)] px-3 py-[var(--opt-pad,12px)] rounded-btn text-left flex items-center gap-2.5 select-none focus-ring pressable disabled:cursor-default enabled:cursor-pointer ${containerStyles[state]}`}
    >
      <span className={`w-[var(--opt-badge,32px)] h-[var(--opt-badge,32px)] rounded-[9px] flex items-center justify-center shrink-0 text-[14px] font-semibold tnum transition-colors ${badgeStyles[state]}`}>
        {state === 'correct' ? <Check className="w-[18px] h-[18px]" strokeWidth={3} /> : state === 'wrong' ? <X className="w-[18px] h-[18px]" strokeWidth={3} /> : letter}
      </span>
      <span className="flex-1 min-w-0 break-words text-[length:var(--opt-size,15px)] leading-[var(--opt-line,1.45)] font-medium tracking-[-0.1px]">{text}</span>
    </button>
  );
}

// The options of one question, spaced by the screen's density.
export function OptionList({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-[var(--opt-gap,10px)]">{children}</div>;
}

export function optionLetter(index: number): string {
  return LETTERS[index] ?? String(index + 1);
}
