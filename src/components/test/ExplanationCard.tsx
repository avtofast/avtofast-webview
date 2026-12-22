'use client';

import React, { useEffect, useRef } from 'react';
import { ArrowRight, BookOpenText, ChevronDown, CircleCheck, CircleX } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n';

interface AnswerFeedbackProps {
  isCorrect: boolean;
  correctLetter?: string;
  correctText?: string;
  explanation?: string;
  reference?: string;
  // Whether the official explanation is showing. Owned by the screen so a new
  // question can close it and the keyboard can toggle it.
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Offered inside the explanation, so the learner never has to close it
  // first to move on. Omitted where there is no next step (exam review end).
  onNext?: () => void;
  // When the next step is not simply the next question.
  nextLabel?: string;
}

// What the learner sees once they have answered. The options themselves carry
// the verdict: green for the right one, red for a wrong pick. On a phone (and
// in Telegram) nothing is added below them — it would push the question off
// the screen — and the official explanation opens as a sheet from the
// WhyButton in the bottom bar. A wide screen has room for the verdict and the
// explanation inline, under the options.
export function AnswerFeedback({
  isCorrect,
  correctLetter,
  correctText,
  explanation,
  reference,
  open,
  onOpenChange,
  onNext,
  nextLabel,
}: AnswerFeedbackProps) {
  const { t } = useT();
  const ref = useRef<HTMLDivElement | null>(null);

  // A wrong answer on a long question can land below the fold.
  useEffect(() => {
    if (!isCorrect) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [isCorrect]);

  if (isCorrect) {
    return (
      <>
        <span className="sr-only md:hidden" role="status">
          {t('feedback.correct')}
        </span>
        <div className="hidden md:flex items-center gap-2.5 px-4 h-12 rounded-btn bg-success-tint text-success-text animate-rise-in" role="status">
          <CircleCheck className="w-5 h-5 shrink-0" />
          <span className="text-[15px] font-semibold">{t('feedback.correct')}</span>
        </div>
      </>
    );
  }

  const hasExplanation = Boolean(explanation);

  return (
    <>
      <span className="sr-only md:hidden" role="status">
        {t('feedback.wrong')}
        {correctLetter ? `. ${t('feedback.correctIs')} ${correctLetter}` : ''}
      </span>
      <div ref={ref} className="hidden md:flex flex-col gap-3 scroll-mb-4 animate-rise-in">
        <div className="rounded-card bg-surface shadow-card overflow-hidden" role="status">
          <div className="flex items-start gap-3 p-4">
            <span className="w-8 h-8 rounded-full bg-danger-tint text-danger-text flex items-center justify-center shrink-0">
              <CircleX className="w-[18px] h-[18px]" />
            </span>
            <div className="min-w-0">
              <div className="type-title text-danger-text">{t('feedback.wrong')}</div>
              {correctLetter && (
                <div className="type-caption text-body mt-0.5">
                  {t('feedback.correctIs')} <span className="font-semibold text-success-text">{correctLetter}</span>
                  {correctText ? <span> — {correctText}</span> : null}
                </div>
              )}
            </div>
          </div>
          {hasExplanation && (
            <button
              type="button"
              onClick={() => onOpenChange(!open)}
              aria-expanded={open}
              aria-keyshortcuts="I"
              className="w-full flex items-center justify-center gap-2 h-12 border-t border-line text-[15px] font-semibold text-brand-text hover:bg-surface-2/60 cursor-pointer focus-ring"
            >
              <BookOpenText className="w-[18px] h-[18px]" />
              {open ? t('feedback.hide') : t('feedback.why')}
              <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>

        {/* Wide screens: inline, under the options. */}
        {hasExplanation && open && (
          <div className="animate-rise-in">
            <ExplanationBody correctLetter={correctLetter} correctText={correctText} explanation={explanation!} reference={reference} />
          </div>
        )}
      </div>

      {/* Phones and Telegram: a sheet over the question. */}
      <BottomSheet
        isOpen={hasExplanation && open}
        onClose={() => onOpenChange(false)}
        title={correctLetter ? t('feedback.sheetTitleLetter', { letter: correctLetter }) : t('feedback.sheetTitle')}
        dialogOnWide={false}
        z="z-[70]"
        className="md:hidden"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              {t('feedback.backToQuestion')}
            </Button>
            {onNext && (
              <Button
                block
                className="flex-1 min-w-0"
                trailing={nextLabel ? undefined : <ArrowRight className="w-[18px] h-[18px]" />}
                onClick={() => {
                  onOpenChange(false);
                  onNext();
                }}
              >
                {nextLabel ?? t('common.next')}
              </Button>
            )}
          </div>
        }
      >
        <ExplanationBody correctLetter={correctLetter} correctText={correctText} explanation={explanation!} reference={reference} />
      </BottomSheet>
    </>
  );
}

// "Why?" in a phone's bottom bar after a wrong answer: opens the official
// explanation, beside the button that moves on.
export function WhyButton({ onClick }: { onClick: () => void }) {
  const { t } = useT();
  return (
    <Button variant="secondary" className="md:hidden !px-4 animate-rise-in" icon={<BookOpenText className="w-[18px] h-[18px]" />} onClick={onClick}>
      {t('feedback.whyShort')}
    </Button>
  );
}

export function ExplanationBody({
  correctLetter,
  correctText,
  explanation,
  reference,
}: {
  correctLetter?: string;
  correctText?: string;
  explanation: string;
  reference?: string;
}) {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-3">
      {correctText && (
        <div className="flex gap-3 p-3.5 rounded-btn bg-success-tint">
          <span className="w-7 h-7 rounded-lg bg-success text-white text-[13px] font-semibold flex items-center justify-center shrink-0">{correctLetter}</span>
          <span className="text-[15px] font-medium text-ink leading-snug pt-0.5">{correctText}</span>
        </div>
      )}
      <div className="p-4 sm:p-5 rounded-card bg-surface shadow-card">
        <div className="flex items-center gap-1.5 type-label text-brand-text mb-2.5">
          <BookOpenText className="w-3.5 h-3.5" />
          <span>
            {t('feedback.official')}
            {reference ? ` · ${reference}` : ''}
          </span>
        </div>
        <p className="type-body text-body whitespace-pre-line selectable">{explanation}</p>
      </div>
    </div>
  );
}
