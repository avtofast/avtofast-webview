'use client';

import React, { useEffect, useRef } from 'react';
import { BookOpenText, ChevronDown, CircleCheck, CircleX } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { AudioExplanation, LockedAudio, type SpokenPlayer } from '@/components/test/AudioExplanation';
import { useT } from '@/i18n';

export interface SpokenExplanation {
  player: SpokenPlayer;
  // Plays or pauses; where the recording is locked, opens the subscription.
  onToggle: () => void;
  locked: boolean;
  // What is left of the free questions, before this one is opened.
  note?: string;
}

interface AnswerFeedbackProps {
  isCorrect: boolean;
  correctLetter?: string;
  correctText?: string;
  explanation?: string;
  reference?: string;
  // The same explanation in plain spoken words, where one is recorded.
  audio?: SpokenExplanation;
  // Whether the official explanation is showing. Owned by the screen so a new
  // question can close it and the keyboard can toggle it.
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // On the last question only: what ends the test, offered inside the
  // explanation too. Between questions there is no button, only the swipe.
  onEnd?: () => void;
  endLabel?: string;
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
  audio,
  open,
  onOpenChange,
  onEnd,
  endLabel,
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
            <ExplanationBody correctLetter={correctLetter} correctText={correctText} explanation={explanation!} reference={reference} audio={audio} />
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
            <Button variant="secondary" className={onEnd ? '' : 'flex-1'} onClick={() => onOpenChange(false)}>
              {t('feedback.backToQuestion')}
            </Button>
            {onEnd && (
              <Button
                block
                className="flex-1 min-w-0"
                onClick={() => {
                  onOpenChange(false);
                  onEnd();
                }}
              >
                {endLabel}
              </Button>
            )}
          </div>
        }
      >
        <ExplanationBody correctLetter={correctLetter} correctText={correctText} explanation={explanation!} reference={reference} audio={audio} />
      </BottomSheet>
    </>
  );
}

// "Why?" in a phone's bottom bar after a wrong answer: opens the official
// explanation. `wide` takes the middle of the bar by itself; `tight` leaves
// room for the button that ends the test, and on the narrowest phones is an
// icon.
export function WhyButton({ onClick, look }: { onClick: () => void; look?: 'wide' | 'tight' }) {
  const { t } = useT();
  const cls = { wide: 'flex-1 min-w-0', tight: 'shrink-0 !px-2.5 !text-[15px]' };
  return (
    <Button
      variant="secondary"
      className={`md:hidden animate-rise-in ${look ? cls[look] : '!px-4'}`}
      icon={<BookOpenText className={`w-[18px] h-[18px] shrink-0 ${look === 'tight' ? 'min-[340px]:hidden' : ''}`} />}
      aria-label={t('feedback.whyShort')}
      onClick={onClick}
    >
      <span className={look === 'tight' ? 'max-[339px]:hidden' : ''}>{t('feedback.whyShort')}</span>
    </Button>
  );
}

export function ExplanationBody({
  correctLetter,
  correctText,
  explanation,
  reference,
  audio,
}: {
  correctLetter?: string;
  correctText?: string;
  explanation: string;
  reference?: string;
  audio?: SpokenExplanation;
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
      {audio?.locked ? (
        <LockedAudio onClick={audio.onToggle} />
      ) : audio ? (
        <div className="flex flex-col gap-1.5">
          <AudioExplanation player={audio.player} onToggle={audio.onToggle} />
          {audio.note && <p className="px-1 type-caption text-muted">{audio.note}</p>}
        </div>
      ) : null}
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
