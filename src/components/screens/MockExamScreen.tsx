'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, CheckCheck, Clock, LoaderCircle, OctagonX, Play, RotateCcw, Target, Trophy, TriangleAlert, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api, ApiError } from '@/services/api';
import { categoryMeta } from '@/data/categories';
import { QuestionMediaViewer } from '@/components/ui/QuestionMediaViewer';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { OptionButton, OptionList, OptionState, optionLetter } from '@/components/test/OptionButton';
import { QuestionNavigator, NavCellState } from '@/components/test/QuestionNavigator';
import { AnswerFeedback, WhyButton } from '@/components/test/ExplanationCard';
import { QuestionLayout, QuestionText, QUESTION_BODY_PAD, QUESTION_FOOTER, QUESTION_HEADER_ROW, QUESTION_PAGE_WIDTH } from '@/components/test/QuestionLayout';
import { QuestionPager, SwipeHint } from '@/components/test/QuestionPager';
import { Page } from '@/components/common/DeviceWrapper';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, BigStat, Card, IconTile, ListGroup, Notice, PageHeader, ProgressBar, Row, SectionHeader } from '@/components/ui/Surface';
import type { ExamRules, MockExamResult, MockExamSession, MockExamVerdict, Question } from '@/types';
import { useT, type Lang, type TFunction } from '@/i18n';

type Phase = 'intro' | 'loading' | 'running' | 'submitting' | 'result';

// Long enough to see the green, and to take in the mistake that ended it.
const AUTO_NEXT_MS = 800;
const END_MS = 1600;

function formatClock(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// The exam as the test centre runs it: an answer is final and judged at once,
// and one mistake over the limit ends the exam on the spot. The server judges
// and counts; the screen only shows what it says.
export function MockExamScreen() {
  const { refresh, setActiveTab, startPractice, practiceRequest, dashboard } = useApp();
  const { haptic } = useTelegram();
  const { t, lang } = useT();

  const [phase, setPhase] = useState<Phase>('intro');
  const [exam, setExam] = useState<MockExamSession | null>(null);
  const [result, setResult] = useState<MockExamResult | null>(null);
  const [error, setError] = useState<'start' | 'submit' | 'answer' | null>(null);
  const [current, setCurrent] = useState(0);
  // What was picked, and the server's verdict on it once it is back.
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [verdicts, setVerdicts] = useState<Record<string, MockExamVerdict>>({});
  const [failed, setFailed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirm, setConfirm] = useState(false);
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
  const submitting = useRef(false);
  // The same verdicts, for the moment a reply arrives: it may be after the
  // learner has answered more.
  const graded = useRef<Record<string, MockExamVerdict>>({});
  // The next step the last answer set off: the next question, or the end.
  const later = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearLater = () => {
    if (later.current) clearTimeout(later.current);
    later.current = null;
  };
  useEffect(() => clearLater, []);

  const start = async () => {
    haptic('medium');
    setPhase('loading');
    setError(null);
    setAnswers({});
    setVerdicts({});
    graded.current = {};
    setFailed(false);
    clearLater();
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
    clearLater();
    setError(null);
    setConfirm(false);
    setPhase('submitting');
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

  const goTo = useCallback(
    (i: number) => {
      if (i < 0 || i >= total) return;
      clearLater();
      setError(null);
      haptic('light');
      setCurrent(i);
    },
    [total, haptic],
  );

  // The next question without an answer, going round; -1 when there is none.
  const nextOpen = (from: number) => {
    for (let step = 1; step < total; step++) {
      const i = (from + step) % total;
      if (!answers[questions[i].id]) return i;
    }
    return -1;
  };

  const choose = useCallback(
    async (choiceId: string) => {
      if (phase !== 'running' || failed || !exam || !question || answers[question.id]) return;
      const at = current;
      const q = question;
      haptic('selection');
      setError(null);
      setAnswers((prev) => ({ ...prev, [q.id]: choiceId }));

      let verdict: MockExamVerdict;
      try {
        verdict = await api.submitMockAnswer(exam.id, q.id, choiceId, Date.now() - shownAt.current);
      } catch (err) {
        // Out of time, or over the limit already: the server has closed the
        // exam. Anything else was a lost request, and the answer is free to
        // be given again.
        if (err instanceof ApiError && err.status === 409) {
          submit();
          return;
        }
        console.warn('exam: answer not saved', err);
        setAnswers((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => id !== q.id)));
        setError('answer');
        return;
      }

      graded.current = { ...graded.current, [q.id]: verdict };
      setVerdicts(graded.current);
      setAnswers((prev) => ({ ...prev, [q.id]: verdict.selectedChoiceId }));
      haptic(verdict.isCorrect ? 'success' : 'error');

      if (verdict.failed) {
        setFailed(true);
        setCurrent(at);
        clearLater();
        later.current = setTimeout(submit, END_MS);
        return;
      }
      const rest = questions.map((x, i) => ({ i, open: !graded.current[x.id] })).filter((x) => x.open);
      if (rest.length === 0) {
        clearLater();
        later.current = setTimeout(submit, END_MS);
      } else if (verdict.isCorrect) {
        const next = (rest.find((x) => x.i > at) ?? rest[0]).i;
        clearLater();
        later.current = setTimeout(() => setCurrent((now) => (now === at ? next : now)), AUTO_NEXT_MS);
      }
    },
    [phase, failed, exam, question, answers, current, questions, haptic, submit],
  );

  // Keyboard, as in practice: 1–9 or A–H to answer, arrows to move.
  useEffect(() => {
    if ((phase !== 'running' && phase !== 'result') || confirm) return;
    const onKey = (e: KeyboardEvent) => {
      // A practice round opened from the result has the keys to itself.
      if (e.metaKey || e.ctrlKey || e.altKey || practiceRequest) return;
      const key = e.key.toLowerCase();
      const idx = /^[1-9]$/.test(key) ? Number(key) - 1 : /^[a-h]$/.test(key) ? key.charCodeAt(0) - 97 : -1;
      if (idx >= 0 && question && idx < question.options.length) choose(question.options[idx].id);
      else if (e.key === 'ArrowRight') goTo(current + 1);
      else if (e.key === 'ArrowLeft') goTo(current - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, confirm, practiceRequest, question, choose, goTo, current]);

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
            <ExamRule icon={CheckCheck}>{t('exam.rule3')}</ExamRule>
            {rules && <ExamRule icon={OctagonX}>{t('exam.ruleFail', { n: rules.questionCount - rules.passCorrectCount + 1 })}</ExamRule>}
            <ExamRule icon={Clock}>{t('exam.rule2')}</ExamRule>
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
  const mistakes = Object.values(verdicts).filter((v) => !v.isCorrect).length;
  const allowed = exam ? Math.max(0, total - exam.passCorrectCount) : 0;
  const verdict = question ? verdicts[question.id] : undefined;
  const wrong = (result?.review ?? []).filter((r) => r.selectedChoiceId && !r.isCorrect);

  const navStates: NavCellState[] = questions.map((q) => {
    if (isResult) {
      const r = reviewById[q.id];
      if (!r || !r.selectedChoiceId) return 'empty';
      return r.isCorrect ? 'correct' : 'wrong';
    }
    const v = verdicts[q.id];
    if (v) return v.isCorrect ? 'correct' : 'wrong';
    return answers[q.id] ? 'answered' : 'empty';
  });

  const optionState = (optionId: string): OptionState => {
    const known = isResult ? review : verdict;
    if (known) {
      if (optionId === known.correctChoiceId) return 'correct';
      if (optionId === known.selectedChoiceId) return 'wrong';
      return 'dimmed';
    }
    return answers[question?.id ?? ''] === optionId ? 'selected' : 'idle';
  };

  // Straight from the result into the questions that cost the points, with
  // the key and the explanation the review brought.
  const practiseMistakes =
    wrong.length > 0
      ? () => {
          const byId = new Map(questions.map((q) => [q.id, q]));
          const again = wrong.flatMap((r) => {
            const q = byId.get(r.questionId);
            return q ? [{ ...q, correctOptionId: r.correctChoiceId, explanation: r.explanation, reference: r.reference }] : [];
          });
          startPractice({ kind: 'retry', questions: again });
        }
      : undefined;

  const lowTime = phase === 'running' && secondsLeft <= 300;
  const criticalTime = phase === 'running' && secondsLeft <= 60;

  return (
    <div className="fixed inset-0 z-50 bg-canvas flex flex-col">
      <header className="shrink-0 frost border-b border-line safe-top">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4`}>
          <div className={QUESTION_HEADER_ROW}>
            <IconButton label={t('common.exit')} onClick={() => (isResult ? setPhase('intro') : setConfirm(true))} className="-ml-2">
              <X className="w-[22px] h-[22px]" />
            </IconButton>
            <div className="flex-1 min-w-0">
              <div className="type-title text-ink truncate">{isResult ? t('exam.resultTitle') : t('exam.title')}</div>
              <div className="type-caption text-muted truncate tnum">
                {t('exam.progress', { current: current + 1, total })}
                {phase === 'running' && (
                  <span className={mistakes > 0 ? 'text-danger-text font-semibold' : ''}> · {t('exam.mistakes', { n: mistakes, max: allowed })}</span>
                )}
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
                {isResult && current === 0 && <ResultBanner t={t} lang={lang} result={result} questions={questions} onRetry={start} onMistakes={practiseMistakes} />}

                <QuestionPager
                  index={current}
                  onPrev={current > 0 && !failed ? () => goTo(current - 1) : undefined}
                  onNext={current < total - 1 && !failed ? () => goTo(current + 1) : undefined}
                >
                  <QuestionLayout
                    key={question.id}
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
                          disabled={phase !== 'running' || failed || Boolean(answers[question.id])}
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

                    {!isResult && verdict && (
                      <span className="sr-only" role="status">
                        {verdict.isCorrect ? t('feedback.correct') : t('feedback.wrong')}
                      </span>
                    )}
                  </QuestionLayout>
                </QuestionPager>
              </>
            )
          )}
        </div>
      </div>

      {phase !== 'submitting' && (
        <footer className="relative shrink-0 frost border-t border-line safe-bottom">
          {/* Over the question, not in it: a lost request moves nothing. */}
          {error === 'submit' && phase === 'running' && (
            <div className="absolute bottom-full inset-x-0 pb-2 px-4 z-10">
              <div className="max-w-2xl mx-auto rounded-btn bg-surface shadow-float">
                <Notice>{t('exam.submitError')}</Notice>
              </div>
            </div>
          )}
          <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto ${QUESTION_FOOTER}`}>
            {failed && !isResult ? (
              <p className="flex-1 h-[52px] flex items-center justify-center gap-2 type-title text-danger-text animate-rise-in" role="alert">
                <OctagonX className="w-5 h-5 shrink-0" />
                {t('exam.failedNow', { n: mistakes })}
              </p>
            ) : (
              <>
                <span className="hidden md:contents">
                  <IconButton label={t('common.prevQuestion')} tone="filled" size="lg" onClick={() => goTo(current - 1)} disabled={current === 0}>
                    <ArrowLeft className="w-5 h-5" />
                  </IconButton>
                </span>
                {error === 'answer' ? (
                  // In the bar, not over the options: they have to be tapped again.
                  <p className="flex-1 min-w-0 h-[52px] flex items-center justify-center gap-2 type-caption font-semibold text-danger-text" role="alert">
                    <TriangleAlert className="w-4 h-4 shrink-0" />
                    {t('exam.answerError')}
                  </p>
                ) : (
                  <div className="hidden lg:block flex-1" />
                )}
                {isResult && review && !review.isCorrect && review.explanation && <WhyButton onClick={() => setExplainOpen(true)} />}
                {error === 'submit' ? (
                  <Button className="flex-1 min-w-0 md:flex-none md:w-80" icon={<RotateCcw className="w-4 h-4" />} onClick={submit}>
                    {t('common.retry')}
                  </Button>
                ) : isResult ? (
                  <Button
                    className="flex-1 min-w-0 md:flex-none md:w-80"
                    variant={current === 0 && wrong.length > 0 ? 'secondary' : 'primary'}
                    trailing={<ArrowRight className="w-5 h-5" />}
                    onClick={() => (current < total - 1 ? goTo(current + 1) : setActiveTab('home'))}
                  >
                    {current < total - 1 ? t('common.next') : t('common.toHome')}
                  </Button>
                ) : verdict && !verdict.isCorrect && answeredCount < total ? (
                  <Button className="flex-1 min-w-0 md:flex-none md:w-80" trailing={<ArrowRight className="w-5 h-5" />} onClick={() => goTo(nextOpen(current))}>
                    {t('common.next')}
                  </Button>
                ) : (
                  <>
                    {error !== 'answer' && <SwipeHint />}
                    <span className="hidden md:contents">
                      <IconButton label={t('common.nextQuestion')} tone="filled" size="lg" className="ml-auto" onClick={() => goTo(current + 1)} disabled={current === total - 1}>
                        <ArrowRight className="w-5 h-5" />
                      </IconButton>
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        </footer>
      )}

      <BottomSheet
        isOpen={confirm}
        onClose={() => setConfirm(false)}
        title={t('exam.confirmExit')}
        z="z-[70]"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)}>
              {t('common.continue')}
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => {
                clearLater();
                setConfirm(false);
                setPhase('intro');
                setExam(null);
              }}
            >
              {t('common.exit')}
            </Button>
          </div>
        }
      >
        <p className="type-body text-body">{t('exam.exitText')}</p>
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
  onMistakes,
}: {
  t: TFunction;
  lang: Lang;
  result: MockExamResult;
  questions: Question[];
  onRetry: () => void;
  onMistakes?: () => void;
}) {
  const answered = result.review.filter((r) => r.selectedChoiceId);
  const wrong = answered.filter((r) => !r.isCorrect).length;
  // Over the mistake limit the exam stopped where it was; otherwise a fail
  // means the time ran out with questions still open.
  const stopped = wrong > result.questionCount - result.passCorrectCount;
  const open = result.questionCount - answered.length;
  const category = new Map(questions.map((q) => [q.id, q.category]));

  // Which topics cost the points, so the next study session goes there.
  const byTopic = new Map<string, { correct: number; total: number }>();
  for (const r of stopped ? answered : result.review) {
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
          <h2 className="type-h1 text-ink mt-2.5">{result.passed ? t('exam.passedTitle') : stopped ? t('exam.failedTitle', { n: wrong }) : t('exam.timeUpTitle', { n: open })}</h2>
          <p className="type-body text-muted mt-1">{stopped && open > 0 ? t('exam.stoppedAt', { n: answered.length }) : t('exam.reviewHint')}</p>
        </div>
        <div className="flex flex-col gap-2.5">
          {onMistakes && (
            <Button block icon={<Target className="w-5 h-5" />} onClick={onMistakes}>
              {t('practice.redoMistakes', { n: wrong })}
            </Button>
          )}
          <Button variant="secondary" block icon={<RotateCcw className="w-4 h-4" />} onClick={onRetry}>
            {t('exam.newExam')}
          </Button>
        </div>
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
