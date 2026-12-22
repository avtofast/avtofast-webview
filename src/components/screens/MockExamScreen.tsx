'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, Clock, EyeOff, FileCheck, LoaderCircle, Play, RotateCcw, Shuffle, Trophy, TriangleAlert, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api } from '@/services/api';
import { categoryMeta } from '@/data/categories';
import { QuestionMediaViewer } from '@/components/ui/QuestionMediaViewer';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { OptionButton, OptionList, OptionState, optionLetter } from '@/components/test/OptionButton';
import { QuestionNavigator, NavCellState } from '@/components/test/QuestionNavigator';
import { AnswerFeedback, WhyButton } from '@/components/test/ExplanationCard';
import { QuestionLayout, QuestionText, QUESTION_BODY_PAD, QUESTION_FOOTER, QUESTION_HEADER_ROW, QUESTION_PAGE_WIDTH } from '@/components/test/QuestionLayout';
import { Page } from '@/components/common/DeviceWrapper';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, BigStat, Card, IconTile, ListGroup, Notice, PageHeader, ProgressBar, Row, SectionHeader } from '@/components/ui/Surface';
import type { ExamRules, MockExamResult, MockExamSession, Question } from '@/types';
import { useT, type Lang, type TFunction } from '@/i18n';

type Phase = 'intro' | 'loading' | 'running' | 'submitting' | 'result';

function formatClock(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function MockExamScreen() {
  const { refresh, setActiveTab, dashboard } = useApp();
  const { haptic } = useTelegram();
  const { t, lang } = useT();

  const [phase, setPhase] = useState<Phase>('intro');
  const [exam, setExam] = useState<MockExamSession | null>(null);
  const [result, setResult] = useState<MockExamResult | null>(null);
  const [error, setError] = useState<'start' | 'submit' | null>(null);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirm, setConfirm] = useState<'submit' | 'exit' | null>(null);
  const [explainOpen, setExplainOpen] = useState(false);

  const [rules, setRules] = useState<ExamRules | null>(null);
  const shownAt = useRef(0);

  useEffect(() => {
    api
      .getExamRules()
      .then(setRules)
      .catch(() => {
        // the intro simply shows dashes
      });
  }, []);
  const pendingSaves = useRef<Promise<unknown>[]>([]);
  const submitting = useRef(false);

  const start = async () => {
    haptic('medium');
    setPhase('loading');
    setError(null);
    setAnswers({});
    setResult(null);
    setCurrent(0);
    submitting.current = false;
    try {
      const e = await api.createMockExam();
      setExam(e);
      setSecondsLeft(Math.round((new Date(e.deadlineAt).getTime() - Date.now()) / 1000));
      setPhase('running');
    } catch (err) {
      console.warn('exam: create failed', err);
      setError('start');
      setPhase('intro');
    }
  };

  const submit = useCallback(async () => {
    if (!exam || submitting.current) return;
    submitting.current = true;
    setConfirm(null);
    setPhase('submitting');
    // Answers are saved as they are picked; the last ones may still be in
    // flight, and the server grades only what it has.
    await Promise.allSettled(pendingSaves.current);
    try {
      const r = await api.submitMockExam(exam.id);
      setResult(r);
      setPhase('result');
      setCurrent(0);
      haptic(r.passed ? 'success' : 'error');
      if (r.passed) {
        try {
          confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
        } catch {
          // decorative only
        }
      }
      refresh();
    } catch (err) {
      console.warn('exam: submit failed', err);
      submitting.current = false;
      setError('submit');
      setPhase('running');
    }
  }, [exam, haptic, refresh]);

  // Countdown against the server's deadline, so a backgrounded tab cannot
  // drift. At zero the exam is handed in as it stands.
  useEffect(() => {
    if (phase !== 'running' || !exam) return;
    const deadline = new Date(exam.deadlineAt).getTime();
    const tick = () => {
      const left = Math.round((deadline - Date.now()) / 1000);
      setSecondsLeft(left);
      if (left <= 0) submit();
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [phase, exam, submit]);

  useEffect(() => {
    shownAt.current = Date.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExplainOpen(false);
  }, [current]);

  const questions = useMemo(() => exam?.questions ?? [], [exam]);
  const total = questions.length;
  const question = questions[current];
  const reviewById = useMemo(() => Object.fromEntries((result?.review ?? []).map((r) => [r.questionId, r])), [result]);

  const choose = useCallback(
    (choiceId: string) => {
      if (phase !== 'running' || !exam || !question) return;
      haptic('selection');
      setAnswers((prev) => ({ ...prev, [question.id]: choiceId }));
      const save = api
        .submitMockAnswer(exam.id, question.id, choiceId, Date.now() - shownAt.current)
        .catch((err) => console.warn('exam: answer not saved', err));
      pendingSaves.current.push(save);
    },
    [phase, exam, question, haptic],
  );

  const goTo = (i: number) => {
    if (i < 0 || i >= total) return;
    haptic('light');
    setCurrent(i);
  };

  if (phase === 'intro' || phase === 'loading') {
    const mocks = dashboard?.completedMockExams ?? 0;
    return (
      <Page width="max-w-2xl">
        <PageHeader title={t('exam.title')} subtitle={t('exam.subtitle')} />

        <Card float className="flex flex-col gap-6 !p-5 sm:!p-6">
          <div className="grid grid-cols-3 divide-x divide-line">
            <ExamFact value={rules ? String(rules.questionCount) : '—'} label={t('exam.factQuestions', { n: rules?.questionCount ?? 0 })} />
            <ExamFact
              value={rules ? String(Math.round(rules.durationSeconds / 60)) : '—'}
              label={t('exam.factMinutes', { n: rules ? Math.round(rules.durationSeconds / 60) : 0 })}
            />
            <ExamFact value={rules ? String(rules.passCorrectCount) : '—'} label={t('exam.factPass')} />
          </div>
          <ul className="flex flex-col gap-3">
            <ExamRule icon={Shuffle}>{t('exam.rule1')}</ExamRule>
            <ExamRule icon={Clock}>{t('exam.rule2')}</ExamRule>
            <ExamRule icon={EyeOff}>{t('exam.rule3')}</ExamRule>
          </ul>
          <Button block loading={phase === 'loading'} icon={<Play className="w-[18px] h-[18px] fill-current" />} onClick={start}>
            {t('exam.start')}
          </Button>
        </Card>

        {error && <Notice>{error === 'submit' ? t('exam.submitError') : t('exam.startError')}</Notice>}

        <ListGroup>
          <Row
            leading={<IconTile icon={Trophy} color="#16A34A" />}
            title={t('exam.mocksTitle')}
            subtitle={mocks >= 3 ? t('exam.mocksDone') : t('exam.mocksHint')}
            trailing={
              <span className="type-title text-ink tnum shrink-0">
                {Math.min(mocks, 3)}
                <span className="text-muted">/3</span>
              </span>
            }
          />
        </ListGroup>
      </Page>
    );
  }

  const isResult = phase === 'result' && result;
  const review = question ? reviewById[question.id] : undefined;
  const answeredCount = Object.keys(answers).length;

  const navStates: NavCellState[] = questions.map((q) => {
    if (isResult) {
      const r = reviewById[q.id];
      if (!r || !r.selectedChoiceId) return 'empty';
      return r.isCorrect ? 'correct' : 'wrong';
    }
    return answers[q.id] ? 'answered' : 'empty';
  });

  const optionState = (optionId: string): OptionState => {
    if (isResult && review) {
      if (optionId === review.correctChoiceId) return 'correct';
      if (optionId === review.selectedChoiceId) return 'wrong';
      return 'dimmed';
    }
    return answers[question?.id ?? ''] === optionId ? 'selected' : 'idle';
  };

  const lowTime = phase === 'running' && secondsLeft <= 300;
  const criticalTime = phase === 'running' && secondsLeft <= 60;

  return (
    <div className="fixed inset-0 z-50 bg-canvas flex flex-col">
      <header className="shrink-0 frost border-b border-line safe-top">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4`}>
          <div className={QUESTION_HEADER_ROW}>
            <IconButton label={t('common.exit')} onClick={() => (isResult ? setPhase('intro') : setConfirm('exit'))} className="-ml-2">
              <X className="w-[22px] h-[22px]" />
            </IconButton>
            <div className="flex-1 min-w-0">
              <div className="type-title text-ink truncate">{isResult ? t('exam.resultTitle') : t('exam.title')}</div>
              <div className="type-caption text-muted truncate tnum">
                {t('exam.progress', { current: current + 1, total })}
                {phase === 'running' ? t('exam.answered', { n: answeredCount }) : ''}
              </div>
            </div>
            {isResult ? (
              <Badge tone={result.passed ? 'success' : 'danger'}>
                {result.correctCount}/{result.questionCount}
              </Badge>
            ) : (
              <span
                className={`flex items-center gap-1.5 h-9 px-3 rounded-full text-[17px] font-semibold tnum tracking-[-0.2px] transition-colors ${
                  criticalTime ? 'bg-danger text-white animate-pulse' : lowTime ? 'bg-warning-tint text-warning-text' : 'bg-surface-2 text-ink'
                }`}
                role="timer"
                aria-label={t('exam.timeLeft')}
              >
                <Clock className="w-4 h-4" />
                {formatClock(secondsLeft)}
              </span>
            )}
          </div>
          {phase === 'running' && <ProgressBar value={total ? (answeredCount / total) * 100 : 0} size="sm" className="hidden md:block" />}
          <QuestionNavigator states={navStates} current={current} onJump={goTo} />
        </div>
      </header>

      <div data-question-scroll className="flex-1 overflow-y-auto overscroll-contain">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto ${QUESTION_BODY_PAD} flex flex-col gap-4`}>
          {phase === 'submitting' ? (
            <div className="mt-20 flex flex-col items-center gap-3 text-muted">
              <LoaderCircle className="w-8 h-8 animate-spin text-brand" />
              <span className="type-body">{t('exam.checking')}</span>
            </div>
          ) : (
            question && (
              <>
                {isResult && current === 0 && <ResultBanner t={t} lang={lang} result={result} questions={questions} onRetry={start} />}

                <div key={question.id} className="animate-rise-in">
                  <QuestionLayout
                    media={
                      question.imageUrl || question.videoUrl ? (
                        <QuestionMediaViewer imageUrl={question.imageUrl} videoUrl={question.videoUrl} revealVideo={Boolean(isResult)} />
                      ) : null
                    }
                  >
                    <QuestionText eyebrow={`${t('common.questionN', { n: current + 1 })} · ${categoryMeta(question.category, lang).title}`}>
                      {question.text}
                    </QuestionText>
                    <OptionList>
                      {question.options.map((opt, idx) => (
                        <OptionButton
                          key={opt.id}
                          index={idx}
                          text={opt.text}
                          state={optionState(opt.id)}
                          disabled={phase !== 'running'}
                          onClick={() => choose(opt.id)}
                        />
                      ))}
                    </OptionList>

                    {isResult && review && (
                      <AnswerFeedback
                        isCorrect={review.isCorrect}
                        correctLetter={(() => {
                          const i = question.options.findIndex((o) => o.id === review.correctChoiceId);
                          return i >= 0 ? optionLetter(i) : undefined;
                        })()}
                        correctText={question.options.find((o) => o.id === review.correctChoiceId)?.text}
                        explanation={review.explanation}
                        reference={review.reference}
                        open={explainOpen}
                        onOpenChange={setExplainOpen}
                        onNext={current < total - 1 ? () => goTo(current + 1) : undefined}
                      />
                    )}

                    {error && phase === 'running' && <Notice>{t('exam.submitError')}</Notice>}
                  </QuestionLayout>
                </div>
              </>
            )
          )}
        </div>
      </div>

      {phase !== 'submitting' && (
        <footer className="shrink-0 frost border-t border-line safe-bottom">
          <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto ${QUESTION_FOOTER}`}>
            <IconButton label={t('common.prevQuestion')} tone="filled" size="lg" onClick={() => goTo(current - 1)} disabled={current === 0}>
              <ArrowLeft className="w-5 h-5" />
            </IconButton>
            <div className="hidden lg:block flex-1" />
            {isResult && review && !review.isCorrect && review.explanation && <WhyButton onClick={() => setExplainOpen(true)} />}
            {!isResult && current < total - 1 && (
              <Button variant="secondary" onClick={() => setConfirm('submit')}>
                {t('exam.submit')}
              </Button>
            )}
            {!isResult && current === total - 1 ? (
              <Button
                variant="success"
                className="flex-1 min-w-0 md:flex-none md:w-80"
                icon={<FileCheck className="w-5 h-5" />}
                onClick={() => (answeredCount < total ? setConfirm('submit') : submit())}
              >
                {t('exam.submitExam')}
              </Button>
            ) : (
              <Button
                className="flex-1 min-w-0 md:flex-none md:w-80"
                variant={isResult || answers[question?.id ?? ''] ? 'primary' : 'secondary'}
                trailing={<ArrowRight className="w-5 h-5" />}
                onClick={() => (current < total - 1 ? goTo(current + 1) : setActiveTab('home'))}
              >
                {current < total - 1 ? (
                  <>
                    <span className="md:hidden">{t('common.next')}</span>
                    <span className="hidden md:inline">{t('common.nextQuestion')}</span>
                  </>
                ) : (
                  t('common.toHome')
                )}
              </Button>
            )}
          </div>
        </footer>
      )}

      <BottomSheet
        isOpen={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'exit' ? t('exam.confirmExit') : t('exam.confirmSubmit')}
        z="z-[70]"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setConfirm(null)}>
              {t('common.continue')}
            </Button>
            <Button
              variant={confirm === 'exit' ? 'danger' : 'success'}
              className="flex-1"
              onClick={() => {
                if (confirm === 'exit') {
                  setConfirm(null);
                  setPhase('intro');
                  setExam(null);
                } else {
                  submit();
                }
              }}
            >
              {confirm === 'exit' ? t('common.exit') : t('exam.submit')}
            </Button>
          </div>
        }
      >
        <p className="type-body text-body">
          {confirm === 'exit'
            ? t('exam.exitText')
            : answeredCount < total
              ? t('exam.unansweredText', { n: total - answeredCount })
              : t('exam.allAnswered')}
        </p>
      </BottomSheet>
    </div>
  );
}

function ExamFact({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center px-2">
      <div className="text-[34px] leading-none font-bold tracking-[-0.04em] text-ink tnum">{value}</div>
      <div className="type-caption text-muted mt-1.5">{label}</div>
    </div>
  );
}

function ExamRule({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 type-body text-body">
      <span className="w-8 h-8 rounded-full bg-surface-2 text-ink flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4" />
      </span>
      {children}
    </li>
  );
}

function ResultBanner({
  t,
  lang,
  result,
  questions,
  onRetry,
}: {
  t: TFunction;
  lang: Lang;
  result: MockExamResult;
  questions: Question[];
  onRetry: () => void;
}) {
  const wrong = result.review.filter((r) => !r.isCorrect).length;
  const category = new Map(questions.map((q) => [q.id, q.category]));

  // Which topics cost the points, so the next study session goes there.
  const byTopic = new Map<string, { correct: number; total: number }>();
  for (const r of result.review) {
    const c = category.get(r.questionId);
    if (!c) continue;
    const row = byTopic.get(c) ?? { correct: 0, total: 0 };
    row.total++;
    if (r.isCorrect) row.correct++;
    byTopic.set(c, row);
  }
  const weak = [...byTopic.entries()].filter(([, r]) => r.correct < r.total).sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total);

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-4 mb-2 animate-rise-in">
      <Card float className="flex flex-col gap-5 !p-5 sm:!p-6">
        <div className="flex items-start justify-between gap-4">
          <BigStat
            label={t('common.result')}
            value={
              <>
                {result.correctCount}
                <span className="text-[30px] text-muted tracking-[-0.02em]">/{result.questionCount}</span>
              </>
            }
            caption={t('exam.passNeed', { n: result.passCorrectCount })}
          />
          <span
            className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 ${
              result.passed ? 'bg-success text-white' : 'bg-danger-tint text-danger-text'
            }`}
          >
            {result.passed ? <Trophy className="w-7 h-7" /> : <TriangleAlert className="w-7 h-7" />}
          </span>
        </div>
        <div>
          <Badge tone={result.passed ? 'success' : 'danger'}>{result.passed ? t('exam.passed') : t('exam.failed')}</Badge>
          <h2 className="type-h1 text-ink mt-2.5">{result.passed ? t('exam.passedTitle') : t('exam.failedTitle', { n: wrong })}</h2>
          <p className="type-body text-muted mt-1">{t('exam.reviewHint')}</p>
        </div>
        <Button variant="secondary" block icon={<RotateCcw className="w-4 h-4" />} onClick={onRetry}>
          {t('exam.newExam')}
        </Button>
      </Card>

      {weak.length > 0 && (
        <section>
          <SectionHeader title={t('exam.weakTopics')} />
          <ListGroup>
            {weak.slice(0, 5).map(([c, r]) => {
              const meta = categoryMeta(c, lang);
              return (
                <Row
                  key={c}
                  leading={<IconTile icon={meta.icon} color={meta.color} size={36} />}
                  title={<span className="block truncate">{meta.title}</span>}
                  subtitle={t('unit.mistakes', { n: r.total - r.correct })}
                  trailing={
                    <span className="type-caption font-semibold text-body tnum shrink-0">
                      {r.correct}/{r.total}
                    </span>
                  }
                />
              );
            })}
          </ListGroup>
        </section>
      )}
    </div>
  );
}
