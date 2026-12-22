'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpenText, Check, Flame, RotateCcw, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { useRoadSigns } from '@/hooks/useRoadSigns';
import { resolveMediaUrl } from '@/services/api';
import { OptionButton, OptionList, OptionState } from '@/components/test/OptionButton';
import { QuestionLayout, QUESTION_BODY_PAD, QUESTION_FOOTER, QUESTION_HEADER_ROW } from '@/components/test/QuestionLayout';
import { QuestionSkeleton, KeyHints } from '@/components/screens/PracticeScreen';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Card, ListGroup, Notice, ProgressBar, Row, SectionHeader, StatStrip } from '@/components/ui/Surface';
import { ProgressRing } from '@/components/ui/ProgressRing';
import {
  buildSession,
  drillCards,
  drillStats,
  grade,
  loadProgress,
  MASTERED_BOX,
  optionsFor,
  saveProgress,
  type DrillCard,
  type DrillProgress,
} from '@/lib/signDrill';
import { useT } from '@/i18n';

interface Step {
  card: DrillCard;
  options: string[];
  // A sign missed earlier in this session, asked once more at the end.
  retry: boolean;
}

interface Outcome {
  key: string;
  correct: boolean;
  retry: boolean;
}

// Learning the road signs by recall: the picture, four names, one right.
// A right answer moves the sign up its Leitner box; a miss shows the Rules'
// own wording and brings the sign back at the end of the session and again
// in the next one.
export function SignDrillScreen() {
  const { signDrill, closeSignDrill } = useApp();
  const { haptic } = useTelegram();
  const { t } = useT();
  const { groups, error, retry: retryLoad } = useRoadSigns();
  const cards = useMemo(() => (groups ? drillCards(groups) : []), [groups]);

  const [progress, setProgress] = useState<DrillProgress>({});
  const [steps, setSteps] = useState<Step[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [done, setDone] = useState(false);
  const autoNext = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealRef = useRef<HTMLDivElement | null>(null);

  // The rule under a missed sign sits below the options: bring it into view.
  useEffect(() => {
    if (picked) revealRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [picked]);

  const group = signDrill?.group;
  const groupTitle = groups?.find((g) => g.key === group)?.title;

  const start = useCallback(() => {
    const p = loadProgress(cards);
    setProgress(p);
    setSteps(buildSession(cards, p, group).map((card) => ({ card, options: optionsFor(card, cards), retry: false })));
    setIndex(0);
    setPicked(null);
    setOutcomes([]);
    setDone(false);
  }, [cards, group]);

  useEffect(() => {
    if (cards.length === 0) return;
    // Building the session from stored progress is this effect's job.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    start();
  }, [cards, start]);

  useEffect(
    () => () => {
      if (autoNext.current) clearTimeout(autoNext.current);
    },
    [],
  );

  const step = steps[index];

  const next = useCallback(() => {
    if (autoNext.current) {
      clearTimeout(autoNext.current);
      autoNext.current = null;
    }
    setPicked(null);
    if (index + 1 >= steps.length) setDone(true);
    else setIndex(index + 1);
  }, [index, steps.length]);

  const choose = useCallback(
    (title: string) => {
      if (!step || picked) return;
      const correct = title === step.card.title;
      setPicked(title);
      haptic(correct ? 'success' : 'error');
      setOutcomes((o) => [...o, { key: step.card.key, correct, retry: step.retry }]);
      // Only the first try counts toward the schedule; the end-of-session
      // retry is for the learner, not the box.
      if (!step.retry) {
        const p = grade(progress, step.card.key, correct);
        setProgress(p);
        saveProgress(p);
      }
      if (!correct && !step.retry) {
        setSteps((s) => [...s, { card: step.card, options: optionsFor(step.card, cards), retry: true }]);
      }
      if (correct) autoNext.current = setTimeout(next, 900);
    },
    [step, picked, haptic, progress, cards, next],
  );

  // Keyboard: 1–4 to answer, Enter / → for the next sign, Esc to leave.
  useEffect(() => {
    if (done || !step) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[1-4]$/.test(e.key) && !picked) choose(step.options[Number(e.key) - 1]);
      else if ((e.key === 'Enter' || e.key === 'ArrowRight') && picked) next();
      else if (e.key === 'Escape') closeSignDrill();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, step, picked, choose, next, closeSignDrill]);

  if (!signDrill) return null;

  const firstTries = outcomes.filter((o) => !o.retry);
  const right = firstTries.filter((o) => o.correct).length;
  let run = 0;
  for (const o of outcomes) run = o.correct ? run + 1 : 0;

  const optionState = (title: string): OptionState => {
    if (!picked) return 'idle';
    if (title === step.card.title) return 'correct';
    if (title === picked) return 'wrong';
    return 'dimmed';
  };

  return (
    <div className="fixed inset-0 z-50 bg-canvas flex flex-col">
      <header className="shrink-0 frost border-b border-line safe-top">
        <div className="w-full max-w-2xl mx-auto px-4 pb-3">
          <div className={QUESTION_HEADER_ROW}>
            <IconButton label={t('common.exit')} onClick={closeSignDrill} className="-ml-2">
              <X className="w-[22px] h-[22px]" />
            </IconButton>
            <div className="flex-1 min-w-0">
              <div className="type-title text-ink truncate">{t('signs.drill')}</div>
              <div className="type-caption text-muted truncate tnum">
                {steps.length > 0 && !done ? `${Math.min(index + 1, steps.length)} / ${steps.length} · ` : ''}
                {groupTitle ?? t('drill.allSigns')}
              </div>
            </div>
            {run >= 3 && !done && (
              <span key={run} className="animate-pop">
                <Badge tone="warning" icon={<Flame className="w-3.5 h-3.5 fill-current" />}>
                  {run}
                </Badge>
              </span>
            )}
          </div>
          {!done && steps.length > 0 && <ProgressBar value={(outcomes.length / steps.length) * 100} size="sm" />}
        </div>
      </header>

      <div data-question-scroll className="flex-1 overflow-y-auto overscroll-contain">
        <div className={`w-full max-w-2xl mx-auto ${QUESTION_BODY_PAD} flex flex-col gap-4`}>
          {error ? (
            <Notice action={t('common.retry')} onAction={retryLoad}>
              {t('signs.loadError')}
            </Notice>
          ) : !groups || steps.length === 0 ? (
            <QuestionSkeleton />
          ) : done ? (
            <DrillSummary
              right={right}
              total={firstTries.length}
              cards={cards}
              progress={progress}
              missed={steps.filter((s) => s.retry).map((s) => s.card)}
              onAgain={start}
              onClose={closeSignDrill}
            />
          ) : (
            <div key={`${step.card.key}-${index}`} className="flex flex-col gap-4 animate-rise-in">
              <QuestionLayout
                stacked
                media={
                  // White in both themes: the signs are drawn for a white sheet.
                  <div className="h-[var(--media-h,12rem)] md:h-56 rounded-card shadow-card bg-white flex items-center justify-center p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveMediaUrl(step.card.imageUrl)} alt={t('common.signAlt')} className="max-w-full max-h-full object-contain" />
                  </div>
                }
              >
                <div className="flex items-center gap-2">
                  {step.retry && <Badge tone="warning">{t('drill.again')}</Badge>}
                  <h2 className="type-title text-ink">{t('drill.which')}</h2>
                </div>
                <OptionList>
                  {step.options.map((title, i) => (
                    <OptionButton key={title} index={i} text={title} state={optionState(title)} disabled={Boolean(picked)} onClick={() => choose(title)} />
                  ))}
                </OptionList>
              </QuestionLayout>

              {picked && (
                <div ref={revealRef} className="scroll-mb-4">
                  <Card className="flex flex-col gap-2.5 animate-rise-in">
                    <div className="flex items-center gap-2">
                      <Badge tone={picked === step.card.title ? 'success' : 'danger'}>
                        {picked === step.card.title ? t('common.correct') : t('common.wrong')}
                      </Badge>
                      <span className="type-title text-ink">
                        <span className="text-brand-text tnum">{step.card.code}</span> · {step.card.title}
                      </span>
                    </div>
                    {step.card.description.length > 0 && (
                      <div className="pt-2.5 border-t border-line">
                        <div className="flex items-center gap-1.5 type-label text-brand-text mb-1.5">
                          <BookOpenText className="w-3.5 h-3.5" />
                          {t('common.signOfficial')}
                        </div>
                        {step.card.description.slice(0, 2).map((p, i) => (
                          <p key={i} className="type-body text-body selectable">
                            {p}
                          </p>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {!done && step && (
        <footer className="shrink-0 frost border-t border-line safe-bottom">
          <div className={`w-full max-w-2xl mx-auto ${QUESTION_FOOTER}`}>
            <KeyHints />
            <Button
              block
              className="lg:w-72 lg:flex-none"
              variant={picked ? 'primary' : 'secondary'}
              onClick={() => (picked ? next() : choose('__skip__'))}
              trailing={<ArrowRight className="w-5 h-5" />}
            >
              {picked ? (index + 1 >= steps.length ? t('common.result') : t('drill.nextSign')) : t('common.dontKnow')}
            </Button>
          </div>
        </footer>
      )}
    </div>
  );
}

function DrillSummary({
  right,
  total,
  cards,
  progress,
  missed,
  onAgain,
  onClose,
}: {
  right: number;
  total: number;
  cards: DrillCard[];
  progress: DrillProgress;
  missed: DrillCard[];
  onAgain: () => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const stats = drillStats(cards, progress);
  const pct = total > 0 ? Math.round((right / total) * 100) : 0;
  const learnedPct = stats.total > 0 ? (stats.learned / stats.total) * 100 : 0;

  return (
    <div className="flex flex-col gap-6 animate-rise-in">
      <Card float className="flex flex-col items-center text-center gap-4 !p-6">
        <ProgressRing
          progress={pct}
          size={120}
          strokeWidth={10}
          color={pct >= 80 ? '#16A34A' : pct >= 50 ? '#D97706' : '#DC2626'}
          label={
            <span className="text-[32px] leading-none font-bold tracking-[-0.04em] text-ink">
              {right}
              <span className="text-[18px] text-muted">/{total}</span>
            </span>
          }
        />
        <div>
          <h2 className="type-h1 text-ink">{pct >= 80 ? t('drill.great') : pct >= 50 ? t('drill.good') : t('drill.needsWork')}</h2>
          <p className="type-body text-muted mt-1 max-w-sm">{t('drill.summaryText')}</p>
        </div>
        <div className="w-full pt-4 border-t border-line flex flex-col gap-3">
          <StatStrip
            items={[
              { label: t('drill.statLearned'), value: stats.learned, tone: 'text-success-text' },
              { label: t('drill.statReview'), value: stats.due },
              { label: t('drill.statNew'), value: stats.fresh },
            ]}
          />
          <div>
            <ProgressBar value={learnedPct} tone="success" />
            <p className="type-caption text-muted mt-1.5 tnum">
              {t('drill.learnedOf', { n: stats.total, learned: stats.learned, box: MASTERED_BOX })}
            </p>
          </div>
        </div>
      </Card>

      <div className="flex flex-col gap-2.5">
        <Button block icon={<RotateCcw className="w-5 h-5" />} onClick={onAgain}>
          {t('drill.more')}
        </Button>
        <Button block variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      </div>

      {missed.length > 0 && (
        <section>
          <SectionHeader title={t('drill.remember')} />
          <ListGroup>
            {missed.map((c) => (
              <Row
                key={c.key}
                leading={
                  <span className="w-11 h-11 rounded-xl bg-white shadow-card flex items-center justify-center p-1 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveMediaUrl(c.imageUrl)} alt="" className="max-w-full max-h-full object-contain" />
                  </span>
                }
                title={c.title}
                subtitle={`${c.code} · ${c.groupTitle}`}
              />
            ))}
          </ListGroup>
        </section>
      )}

      {missed.length === 0 && total > 0 && (
        <div className="flex items-center justify-center gap-2 type-caption text-success-text">
          <Check className="w-4 h-4" /> {t('drill.noMistakes')}
        </div>
      )}
    </div>
  );
}
