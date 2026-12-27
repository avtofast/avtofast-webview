'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Lightbulb, RotateCcw, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api, ApiError } from '@/services/api';
import { useT } from '@/i18n';
import { QuestionMediaViewer } from '@/components/ui/QuestionMediaViewer';
import { OptionButton, OptionList, OptionState } from '@/components/test/OptionButton';
import { QuestionLayout, QuestionText, QUESTION_BODY_PAD, QUESTION_FOOTER, QUESTION_HEADER_ROW, QUESTION_PAGE_WIDTH } from '@/components/test/QuestionLayout';
import { QuestionSkeleton } from '@/components/screens/PracticeScreen';
import { Button, IconButton } from '@/components/ui/Button';
import { BigStat, Card, Notice, ProgressBar, SectionHeader } from '@/components/ui/Surface';
import type { Question, TwinPair } from '@/types';

// A pair is three steps: one question, its twin, and the two side by side.
type Step = 0 | 1 | 'compare';
type Answers = Record<string, string>;

// "Egizak savollar": two questions that look alike, answered one after the
// other, then what tells them apart. The first comes without a hint, the
// second with the telling words marked, so the eye learns where to look.
export function TwinsScreen() {
  const { twinsOpen, twinsResume, closeTwins } = useApp();
  const { haptic } = useTelegram();
  const { t } = useT();

  const [pairs, setPairs] = useState<TwinPair[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<Step>(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [done, setDone] = useState(false);
  const session = useRef('');
  const shownAt = useRef(0);
  const answered = useRef(false);
  // The session left halfway to begin with; after it come new ones.
  const resumeId = useRef(twinsResume);
  const scroller = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    setPairs(null);
    setFailed(false);
    setIndex(0);
    setStep(0);
    setAnswers({});
    setDone(false);
    answered.current = false;
    try {
      const s = await api.startTwins(resumeId.current);
      if (s.pairs.length === 0) throw new Error('empty');
      session.current = s.id;
      resumeId.current = undefined;
      const given = Object.fromEntries(s.given.map((a) => [a.questionId, a.selectedChoiceId]));
      const at = s.pairs.findIndex((p) => p.questions.some((q) => !given[q.id]));
      if (s.given.length > 0 && at >= 0) {
        answered.current = true;
        setAnswers(given);
        setIndex(at);
        setStep(given[s.pairs[at].questions[0].id] ? 1 : 0);
      }
      shownAt.current = Date.now();
      setPairs(s.pairs);
    } catch (err) {
      console.warn('twins: start failed', err);
      // Finished on another device: the next try begins a new one.
      if (err instanceof ApiError && err.status === 404) resumeId.current = undefined;
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // Fetching the first set is what opening the screen does.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const complete = useCallback(() => {
    if (!answered.current) return;
    answered.current = false;
    api.completePractice(session.current).catch((err) => console.warn('twins: complete failed', err));
  }, []);

  const close = useCallback(() => {
    const given = (pairs ?? []).flatMap((p) => p.questions).filter((q) => answers[q.id]);
    const halfway = !done && given.length < (pairs?.length ?? 0) * 2;
    // Left halfway, it stays open to go on with.
    if (!halfway) complete();
    closeTwins(
      session.current && pairs
        ? { id: session.current, answeredCount: given.length, correctCount: given.filter((q) => answers[q.id] === q.correctOptionId).length, over: !halfway }
        : undefined,
    );
  }, [complete, closeTwins, pairs, answers, done]);

  const pair = pairs?.[index];
  const question = pair && step !== 'compare' ? pair.questions[step] : undefined;
  const picked = question && answers[question.id];

  const answer = useCallback(
    (choiceId: string) => {
      if (!question || picked) return;
      haptic(choiceId === question.correctOptionId ? 'success' : 'error');
      setAnswers((a) => ({ ...a, [question.id]: choiceId }));
      answered.current = true;
      api
        .submitPracticeAnswer(session.current, question.id, choiceId, Date.now() - shownAt.current)
        .catch((err) => console.warn('twins: answer not saved', err));
    },
    [question, picked, haptic],
  );

  const next = useCallback(() => {
    if (!pairs || done || (question && !picked)) return;
    haptic('light');
    scroller.current?.scrollTo({ top: 0 });
    shownAt.current = Date.now();
    if (step !== 'compare') setStep(step === 0 ? 1 : 'compare');
    else if (index + 1 < pairs.length) {
      setIndex(index + 1);
      setStep(0);
    } else {
      complete();
      setDone(true);
    }
  }, [pairs, done, question, picked, step, index, haptic, complete]);

  // Keyboard: 1–9 to answer, Enter / → for the next step, Esc to leave.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) {
        const option = question?.options[Number(e.key) - 1];
        if (option) answer(option.id);
      } else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !(e.target as HTMLElement).closest?.('button'))) next();
      else if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, answer, next, close]);

  if (!twinsOpen) return null;

  const optionState = (id: string): OptionState => {
    if (!picked) return 'idle';
    if (id === question?.correctOptionId) return 'correct';
    return id === picked ? 'wrong' : 'dimmed';
  };
  const stepNumber = step === 'compare' ? 2 : step;
  const running = pair && !done;

  return (
    <div className="fixed inset-0 z-50 bg-canvas flex flex-col">
      <header className="shrink-0 frost border-b border-line safe-top">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4 pb-2.5`}>
          <div className={QUESTION_HEADER_ROW}>
            <IconButton label={t('common.exit')} onClick={close} className="-ml-2">
              <X className="w-[22px] h-[22px]" />
            </IconButton>
            <div className="flex-1 min-w-0">
              <div className="type-title text-ink truncate">{t('twins.title')}</div>
              <div className="type-caption text-muted tnum truncate">
                {running ? t('twins.pairOf', { n: index + 1, total: pairs.length }) : t('twins.subtitle')}
              </div>
            </div>
          </div>
          {running && (
            <div className="flex gap-1.5" aria-hidden>
              {[0, 1, 2].map((i) => (
                <ProgressBar key={i} size="sm" value={i < stepNumber || (i === stepNumber && (picked || step === 'compare')) ? 100 : 0} />
              ))}
            </div>
          )}
        </div>
      </header>

      <div ref={scroller} data-question-scroll className="flex-1 overflow-y-auto overscroll-contain">
        <div className={`w-full ${question ? QUESTION_PAGE_WIDTH : 'max-w-2xl'} ${QUESTION_BODY_PAD} mx-auto`}>
          {failed ? (
            <Notice action={t('common.retry')} onAction={load}>
              {t('twins.loadError')}
            </Notice>
          ) : !pairs || !pair ? (
            <QuestionSkeleton />
          ) : done ? (
            <Result pairs={pairs} answers={answers} />
          ) : question ? (
            <div key={question.id} className="animate-rise-in">
              <QuestionLayout media={question.imageUrl ? <QuestionMediaViewer imageUrl={question.imageUrl} /> : null}>
                <QuestionText eyebrow={t(step === 0 ? 'twins.first' : 'twins.second')}>
                  {step === 1 ? <Marked text={question.text} mark={pair.marks[1]} /> : question.text}
                </QuestionText>
                <OptionList>
                  {question.options.map((o, i) => (
                    <OptionButton key={o.id} index={i} text={o.text} state={optionState(o.id)} disabled={Boolean(picked)} onClick={() => answer(o.id)} />
                  ))}
                </OptionList>
              </QuestionLayout>
            </div>
          ) : (
            <div key={`${index}-compare`} className="animate-rise-in">
              <Comparison pair={pair} answers={answers} />
            </div>
          )}
        </div>
      </div>

      {pair && (
        <footer className="shrink-0 frost border-t border-line safe-bottom">
          <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto ${QUESTION_FOOTER} md:justify-end`}>
            {done ? (
              <>
                <Button block variant="secondary" className="md:w-56 md:flex-none" onClick={close}>
                  {t('practice.finish')}
                </Button>
                <Button block className="md:w-56 md:flex-none" icon={<RotateCcw className="w-[18px] h-[18px]" />} onClick={load}>
                  {t('twins.more')}
                </Button>
              </>
            ) : (
              <Button block className="md:w-72 md:flex-none" trailing={<ArrowRight className="w-5 h-5" />} disabled={Boolean(question) && !picked} onClick={next}>
                {step === 0 ? t('twins.toTwin') : step === 1 ? t('twins.toCompare') : index + 1 < pairs!.length ? t('twins.nextPair') : t('twins.toResult')}
              </Button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}

// The words that tell the twins apart, on yellow.
function Marked({ text, mark }: { text: string; mark: string }) {
  const at = mark ? text.indexOf(mark) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-warning-line/50 text-inherit rounded-[6px] px-1 -mx-0.5 box-decoration-clone">{mark}</mark>
      {text.slice(at + mark.length)}
    </>
  );
}

function Comparison({ pair, answers }: { pair: TwinPair; answers: Answers }) {
  const { t } = useT();
  const pictures = (pair.samePicture ? pair.questions.slice(0, 1) : pair.questions).filter((q) => q.imageUrl);
  return (
    <div className="flex flex-col gap-3">
      {pictures.length > 0 && (
        <div className={`grid gap-2 ${pictures.length > 1 ? 'grid-cols-2' : 'max-w-md w-full mx-auto'}`}>
          {pictures.map((q) => (
            <div key={q.id} className="min-w-0">
              <QuestionMediaViewer imageUrl={q.imageUrl} small={pictures.length > 1} />
              {pictures.length > 1 && <div className="type-caption text-muted text-center mt-1 tnum">{pair.questions.indexOf(q) + 1}</div>}
            </div>
          ))}
        </div>
      )}
      {/* Before the questions: they were just read, and on a small phone what
          comes last is below the fold. */}
      <Card className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 type-label text-warning-text">
          <Lightbulb className="w-4 h-4" />
          {t('twins.difference')}
        </div>
        <p className="type-body text-ink selectable">{pair.note}</p>
      </Card>
      <Card padded={false} className="divide-y divide-line">
        {pair.questions.map((q, i) => (
          <Side key={q.id} n={i + 1} question={q} mark={pair.marks[i]} picked={answers[q.id]} />
        ))}
      </Card>
    </div>
  );
}

function Side({ n, question, mark, picked }: { n: number; question: Question; mark: string; picked?: string }) {
  const { t } = useT();
  const text = (id?: string) => question.options.find((o) => o.id === id)?.text;
  return (
    <div className="flex gap-3 p-4">
      <span className="shrink-0 w-6 h-6 rounded-full bg-surface-2 text-body type-caption font-semibold tnum flex items-center justify-center">{n}</span>
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <p className="type-body font-medium text-ink selectable">
          <Marked text={question.text} mark={mark} />
        </p>
        <p className="flex items-start gap-1.5 type-body font-medium text-success-text">
          <Check className="w-4 h-4 mt-[3px] shrink-0" strokeWidth={3} aria-label={t('common.correct')} />
          <span className="min-w-0 break-words">{text(question.correctOptionId)}</span>
        </p>
        {picked && picked !== question.correctOptionId && (
          <p className="flex items-start gap-1.5 type-body text-danger-text">
            <X className="w-4 h-4 mt-[3px] shrink-0" strokeWidth={3} aria-label={t('twins.yours')} />
            <span className="min-w-0 break-words">{text(picked)}</span>
          </p>
        )}
      </div>
    </div>
  );
}

// How many pairs were told apart, and the missed ones to read once more.
function Result({ pairs, answers }: { pairs: TwinPair[]; answers: Answers }) {
  const { t } = useT();
  const missed = pairs.filter((p) => p.questions.some((q) => answers[q.id] !== q.correctOptionId));
  const right = pairs.length - missed.length;
  return (
    <div className="flex flex-col gap-6 animate-rise-in">
      <Card float className="flex flex-col gap-4 !p-5 sm:!p-6">
        <BigStat
          label={t('twins.resultLabel')}
          value={
            <>
              {right}
              <span className="text-[32px] text-muted tracking-[-0.02em]"> / {pairs.length}</span>
            </>
          }
          caption={missed.length === 0 ? t('twins.resultAll') : t('twins.resultSome')}
        />
        <ProgressBar value={(right / pairs.length) * 100} tone="success" />
      </Card>
      {missed.length > 0 && (
        <section>
          <SectionHeader title={t('twins.missed')} />
          <div className="flex flex-col gap-8">
            {missed.map((p) => (
              <Comparison key={p.questions[0].id} pair={p} answers={answers} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
