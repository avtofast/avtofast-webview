'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, CircleHelp, Clock, EyeOff, Layers, Play, Target, TriangleAlert, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api } from '@/services/api';
import { categoryMeta, groupTitle } from '@/data/categories';
import { useT, type Lang, type TFunction, type RichFunction } from '@/i18n';
import { DEFAULT_DAILY, DEFAULT_WHEN, readGoal, saveGoal, type DailyId, type ExamWhenId } from '@/lib/goal';
import { GoalPicker } from '@/components/learning/GoalPicker';
import { LanguagePicker } from '@/components/learning/LanguagePicker';
import { QuestionMediaViewer } from '@/components/ui/QuestionMediaViewer';
import { OptionButton, OptionList } from '@/components/test/OptionButton';
import { QuestionLayout, QuestionText, QUESTION_BODY_PAD, QUESTION_FOOTER, QUESTION_HEADER_ROW, QUESTION_PAGE_WIDTH } from '@/components/test/QuestionLayout';
import { QuestionSkeleton } from '@/components/screens/PracticeScreen';
import { MasteryMap, passVerdict } from '@/components/learning/MasteryMap';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, BigStat, Card, Notice, ProgressBar, SectionHeader } from '@/components/ui/Surface';
import type { DiagnosticSummary, Question } from '@/types';

type Stage = 'intro' | 'goal' | 'loading' | 'test' | 'scoring' | 'result' | 'error';

const ADVANCE_MS = 350;

// The placement test: sixteen questions, two from every topic group, no
// answers shown until the end, and "Bilmayman" for honest gaps — a guess
// that happens to be right would hide exactly what needs work.
export function DiagnosticScreen() {
  const { diagnosticOpen, closeDiagnostic, startPractice } = useApp();
  const { haptic } = useTelegram();
  const { t, rich, lang } = useT();

  // A goal already given (in the browser onboarding, or an earlier placement
  // test) is not asked for again: intro leads straight to the test.
  const [knownGoal] = useState(() => readGoal());
  const [stage, setStage] = useState<Stage>('intro');
  const [when, setWhen] = useState<ExamWhenId>(knownGoal?.when ?? DEFAULT_WHEN);
  const [daily, setDaily] = useState<DailyId>(knownGoal?.daily ?? DEFAULT_DAILY);
  const [session, setSession] = useState<{ id: string; questions: Question[] } | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<DiagnosticSummary | null>(null);
  const [error, setError] = useState<'start' | 'score' | null>(null);
  const shownAt = useRef(0);
  const pending = useRef<Promise<unknown>[]>([]);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (advance.current) clearTimeout(advance.current);
    },
    [],
  );

  const start = useCallback(async () => {
    setStage('loading');
    setError(null);
    // The goal is a nicety; the test does not wait on it or fail with it.
    if (!knownGoal) saveGoal({ when, daily }).catch((err) => console.warn('onboarding not saved', err));
    try {
      const s = await api.startDiagnostic();
      if (s.questions.length === 0) throw new Error('empty');
      setSession(s);
      setIndex(0);
      setPicked(null);
      pending.current = [];
      shownAt.current = Date.now();
      setStage('test');
    } catch (err) {
      console.warn('diagnostic: start failed', err);
      setError('start');
      setStage('error');
    }
  }, [daily, when, knownGoal]);

  const finish = useCallback(async () => {
    if (!session) return;
    setStage('scoring');
    await Promise.allSettled(pending.current);
    try {
      const r = await api.completeDiagnostic(session.id);
      setResult(r);
      haptic('success');
      setStage('result');
    } catch (err) {
      console.warn('diagnostic: scoring failed', err);
      setError('score');
      setStage('error');
    }
  }, [session, haptic]);

  const next = useCallback(() => {
    if (!session) return;
    setPicked(null);
    shownAt.current = Date.now();
    if (index + 1 >= session.questions.length) finish();
    else setIndex(index + 1);
  }, [session, index, finish]);

  const answer = useCallback(
    (choiceId: string | null) => {
      if (!session || picked || stage !== 'test') return;
      const q = session.questions[index];
      if (choiceId) {
        haptic('selection');
        setPicked(choiceId);
        pending.current.push(
          api.submitPracticeAnswer(session.id, q.id, choiceId, Date.now() - shownAt.current).catch((err) => console.warn('diagnostic: answer not saved', err)),
        );
        advance.current = setTimeout(next, ADVANCE_MS);
      } else {
        haptic('light');
        next();
      }
    },
    [session, picked, stage, index, haptic, next],
  );

  // 1–4 to answer, 0 or ? for "Bilmayman".
  useEffect(() => {
    if (stage !== 'test' || !session) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const q = session.questions[index];
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= q.options.length) answer(q.options[Number(e.key) - 1].id);
      else if (e.key === '0' || e.key === '?') answer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, session, index, answer]);

  if (!diagnosticOpen) return null;

  const total = session?.questions.length ?? 16;
  const q = session?.questions[index];

  return (
    <div className="fixed inset-0 z-50 bg-canvas flex flex-col">
      <header className="shrink-0 frost border-b border-line safe-top">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4 pb-2.5`}>
          <div className={QUESTION_HEADER_ROW}>
            <IconButton label={t('common.close')} onClick={closeDiagnostic} className="-ml-2">
              <X className="w-[22px] h-[22px]" />
            </IconButton>
            <div className="flex-1 min-w-0">
              <div className="type-title text-ink truncate">{t('diag.title')}</div>
              <div className="type-caption text-muted tnum truncate">
                {stage === 'test'
                  ? `${index + 1} / ${total} · ${q ? categoryMeta(q.category, lang).title : ''}`
                  : `${t('unit.qTa', { n: total })} · ${t('unit.minApprox', { n: 8 })}`}
              </div>
            </div>
          </div>
          {stage === 'test' && <ProgressBar value={(index / total) * 100} size="sm" />}
        </div>
      </header>

      <div data-question-scroll className="flex-1 overflow-y-auto overscroll-contain">
        <div className={`w-full ${stage === 'test' ? `${QUESTION_PAGE_WIDTH} ${QUESTION_BODY_PAD}` : 'max-w-xl px-4 py-6'} mx-auto flex flex-col gap-6`}>
          {stage === 'intro' && <Intro t={t} skipGoal={Boolean(knownGoal)} onStart={() => (knownGoal ? start() : setStage('goal'))} />}

          {stage === 'goal' && (
            <div className="flex flex-col gap-6 animate-rise-in">
              <div>
                <h1 className="type-display text-ink">{t('goal.title')}</h1>
                <p className="type-body text-muted mt-1">{t('goal.subtitle')}</p>
              </div>
              <GoalPicker when={when} daily={daily} onWhen={setWhen} onDaily={setDaily} />
              <Button block icon={<Play className="w-[18px] h-[18px] fill-current" />} onClick={start}>
                {t('common.startTest')}
              </Button>
            </div>
          )}

          {(stage === 'loading' || stage === 'scoring') && (
            <div className="flex flex-col gap-4">
              {stage === 'scoring' && <p className="type-body text-muted text-center">{t('diag.scoring')}</p>}
              <QuestionSkeleton />
            </div>
          )}

          {stage === 'error' && (
            <div className="flex flex-col gap-4">
              <Notice action={t('common.retry')} onAction={session ? finish : start}>
                {error === 'score' ? t('diag.scoreError') : t('diag.startError')}
              </Notice>
              <Button variant="secondary" onClick={closeDiagnostic}>
                {t('common.close')}
              </Button>
            </div>
          )}

          {stage === 'test' && q && (
            <div key={q.id} className="animate-rise-in">
              <QuestionLayout
                media={q.imageUrl ? <QuestionMediaViewer imageUrl={q.imageUrl} /> : null}
              >
                <QuestionText eyebrow={t('common.questionN', { n: index + 1 })}>{q.text}</QuestionText>
                <OptionList>
                  {q.options.map((o, i) => (
                    <OptionButton key={o.id} index={i} text={o.text} state={picked === o.id ? 'selected' : picked ? 'dimmed' : 'idle'} disabled={Boolean(picked)} onClick={() => answer(o.id)} />
                  ))}
                </OptionList>
              </QuestionLayout>
            </div>
          )}

          {stage === 'result' && result && (
            <Result
              t={t}
              rich={rich}
              lang={lang}
              result={result}
              onLesson={() => {
                closeDiagnostic();
                startPractice({ kind: 'lesson' });
              }}
              onHome={closeDiagnostic}
            />
          )}
        </div>
      </div>

      {stage === 'test' && (
        <footer className="shrink-0 frost border-t border-line safe-bottom">
          <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto ${QUESTION_FOOTER}`}>
            <p className="hidden md:block flex-1 type-caption text-faint">{t('diag.footerHint')}</p>
            <Button block className="md:w-72 md:flex-none" variant="secondary" icon={<CircleHelp className="w-[18px] h-[18px]" />} onClick={() => answer(null)} disabled={Boolean(picked)}>
              {t('common.dontKnow')}
            </Button>
          </div>
        </footer>
      )}
    </div>
  );
}

function Intro({ t, skipGoal, onStart }: { t: TFunction; skipGoal: boolean; onStart: () => void }) {
  return (
    <div className="flex flex-col gap-6 animate-rise-in">
      {/* Straight from the bot's button, before home ever asked. */}
      {!skipGoal && <LanguagePicker />}
      <div className="flex flex-col items-center text-center gap-4 pt-2">
        <span className="w-16 h-16 rounded-[22px] bg-brand text-white flex items-center justify-center">
          <Target className="w-8 h-8" />
        </span>
        <div>
          <h1 className="type-display text-ink">{t('diag.introTitle')}</h1>
          <p className="type-body text-muted mt-2 max-w-sm mx-auto">{t('diag.introText')}</p>
        </div>
      </div>
      <Card className="flex flex-col gap-4">
        <Rule icon={Layers}>{t('diag.rule1')}</Rule>
        <Rule icon={EyeOff}>{t('diag.rule2')}</Rule>
        <Rule icon={CircleHelp}>{t('diag.rule3')}</Rule>
        <Rule icon={Clock}>{t('diag.rule4')}</Rule>
      </Card>
      {skipGoal ? (
        <Button block icon={<Play className="w-[18px] h-[18px] fill-current" />} onClick={onStart}>
          {t('common.startTest')}
        </Button>
      ) : (
        <Button block trailing={<ArrowRight className="w-5 h-5" />} onClick={onStart}>
          {t('common.continue')}
        </Button>
      )}
    </div>
  );
}

function Rule({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 type-body text-body">
      <span className="w-8 h-8 rounded-full bg-surface-2 text-ink flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4" />
      </span>
      {children}
    </div>
  );
}

function Result({
  t,
  rich,
  lang,
  result,
  onLesson,
  onHome,
}: {
  t: TFunction;
  rich: RichFunction;
  lang: Lang;
  result: DiagnosticSummary;
  onLesson: () => void;
  onHome: () => void;
}) {
  const pct = Math.round(result.passProbability * 100);
  const verdict = passVerdict(result.passProbability, t);
  const focus = [...result.groups].sort((a, b) => a.mastery - b.mastery).slice(0, 3);

  return (
    <div className="flex flex-col gap-6 animate-rise-in">
      <Card float className="flex flex-col gap-4 !p-5 sm:!p-6">
        <BigStat
          label={t('learn.passChance')}
          value={
            <>
              {pct}
              <span className="text-[32px] text-muted tracking-[-0.02em]">%</span>
            </>
          }
          badge={<Badge tone={verdict.tone}>{verdict.label}</Badge>}
          caption={t('diag.resultCaption', { total: result.total, correct: result.correct })}
        />
        <ProgressBar value={pct} tone={verdict.tone === 'success' ? 'success' : verdict.tone === 'danger' ? 'danger' : 'brand'} />
        <p className="type-body text-body">{verdict.text}</p>
      </Card>

      <section>
        <SectionHeader title={t('diag.map')} />
        <MasteryMap groups={result.groups} sort />
      </section>

      <Card className="flex flex-col gap-3">
        <span className="type-label text-muted">{t('diag.plan')}</span>
        <p className="type-body text-body">
          {rich('diag.planText', { focus: <b className="text-ink">{focus.map((g) => groupTitle(g.key, g.title, lang)).join(', ')}</b> })}
        </p>
        {pct < 15 && (
          <div className="flex items-start gap-2 type-caption text-warning-text">
            <TriangleAlert className="w-4 h-4 shrink-0 mt-px" />
            {t('diag.lowWarning')}
          </div>
        )}
      </Card>

      <div className="flex flex-col gap-2.5">
        <Button block icon={<Play className="w-[18px] h-[18px] fill-current" />} onClick={onLesson}>
          {t('diag.startLesson')}
        </Button>
        <Button block variant="secondary" onClick={onHome}>
          {t('common.toHome')}
        </Button>
      </div>
    </div>
  );
}
