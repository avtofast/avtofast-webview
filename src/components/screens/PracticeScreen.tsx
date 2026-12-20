'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Flame, RotateCcw, Target, TriangleAlert, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api } from '@/services/api';
import { categoryMeta } from '@/data/categories';
import { QuestionMediaViewer } from '@/components/ui/QuestionMediaViewer';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Card, IconTile, ListGroup, ProgressBar, Row, SectionHeader, Skeleton, StatStrip } from '@/components/ui/Surface';
import { OptionButton, OptionState, optionLetter } from '@/components/test/OptionButton';
import { QuestionNavigator, NavCellState } from '@/components/test/QuestionNavigator';
import { AnswerFeedback } from '@/components/test/ExplanationCard';
import { QuestionLayout, QUESTION_PAGE_WIDTH } from '@/components/test/QuestionLayout';
import type { PracticeRequest, PracticeSession, Question } from '@/types';
import { EXAM_PASS_RATIO, EXAM_PASS_RULE, scoreTone } from '@/lib/exam';

// Long enough to see the green, short enough not to wait for it.
const AUTO_NEXT_MS = 800;

interface AnswerRecord {
  choiceId: string;
  // When it was answered and how long it took, for the streak and the pace.
  at: number;
  ms: number;
  isCorrect: boolean;
  correctChoiceId?: string;
  explanation?: string;
  reference?: string;
}

function sessionTitle(request: PracticeRequest): { title: string; subtitle: string } {
  if (request.kind === 'topic_test') {
    return { title: categoryMeta(request.category).title, subtitle: `${request.testIndex}-test` };
  }
  if (request.kind === 'sign') {
    return { title: `${request.code} belgisi`, subtitle: request.title };
  }
  if (request.kind === 'ticket') {
    return { title: `${request.ticketNumber}-bilet`, subtitle: 'Imtihon biletlari' };
  }
  if (request.kind === 'retry') {
    return { title: 'Xatolarni qayta ishlash', subtitle: `${request.questions.length} ta savol` };
  }
  if (request.kind === 'mistakes') {
    return { title: 'Xatolar ustida ishlash', subtitle: request.category ? categoryMeta(request.category).title : 'Barcha mavzular' };
  }
  return { title: 'Aralash mashq', subtitle: request.category ? categoryMeta(request.category).title : 'Barcha mavzular' };
}

export function PracticeScreen() {
  const { practiceRequest, closePractice, startPractice, topics, ticketCount } = useApp();
  const { haptic } = useTelegram();

  const [session, setSession] = useState<PracticeSession | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerRecord>>({});
  const [finished, setFinished] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);

  const shownAt = useRef(0);
  const completed = useRef(false);
  const autoNext = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  // Only the latest load may fill the screen; an earlier one still in flight
  // (a quick retry, or React re-running the effect) is discarded.
  const loadSeq = useRef(0);

  const cancelAutoNext = () => {
    if (autoNext.current) {
      clearTimeout(autoNext.current);
      autoNext.current = null;
    }
  };

  const load = useCallback(async (request: PracticeRequest) => {
    const seq = ++loadSeq.current;
    setSession(null);
    setLoadError(null);
    setCurrent(0);
    setAnswers({});
    setFinished(false);
    setReviewing(false);
    completed.current = false;
    if (request.kind === 'retry') {
      setSession({ id: '', request, questions: request.questions });
      return;
    }
    try {
      const s = await api.startPractice(request);
      if (seq !== loadSeq.current) return;
      if (s.questions.length === 0) {
        setLoadError("Bu bo'limda hozircha savol yo'q.");
        return;
      }
      setSession(s);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      console.warn('practice: start failed', err);
      setLoadError("Testni yuklab bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.");
    }
  }, []);

  useEffect(() => {
    if (!practiceRequest) return;
    // Loading the session is this effect's whole job.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(practiceRequest);
    return cancelAutoNext;
  }, [practiceRequest, load]);

  // Each question starts its own clock, at the top of the page, with its
  // explanation closed.
  useEffect(() => {
    shownAt.current = Date.now();
    scrollRef.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExplainOpen(false);
  }, [current, session]);

  const questions = useMemo(() => session?.questions ?? [], [session]);
  const total = questions.length;
  const question: Question | undefined = questions[current];
  const answer = question ? answers[question.id] : undefined;
  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.values(answers).filter((a) => a.isCorrect).length;
  const wrongCount = answeredCount - correctCount;
  const streak = useMemo(() => streaks(answers), [answers]);

  const markCompleted = useCallback(() => {
    if (!session?.id || completed.current || answeredCount === 0) return;
    completed.current = true;
    api.completePractice(session.id).catch((err) => {
      completed.current = false;
      console.warn('practice: complete failed', err);
    });
  }, [session, answeredCount]);

  const finish = useCallback(() => {
    cancelAutoNext();
    setConfirmFinish(false);
    setFinished(true);
    setReviewing(false);
    markCompleted();
    scrollRef.current?.scrollTo({ top: 0 });
  }, [markCompleted]);

  // The auto-advance timer outlives the render that set it; it must call the
  // finish of the moment it fires, which knows every answer given since.
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  const close = useCallback(() => {
    cancelAutoNext();
    markCompleted();
    closePractice();
  }, [markCompleted, closePractice]);

  const goTo = useCallback(
    (index: number) => {
      cancelAutoNext();
      if (index < 0 || index >= total) return;
      haptic('light');
      setCurrent(index);
    },
    [total, haptic],
  );

  const goNext = useCallback(() => {
    if (current < total - 1) {
      goTo(current + 1);
      return;
    }
    if (reviewing) {
      setFinished(true);
      return;
    }
    if (answeredCount < total) {
      setConfirmFinish(true);
      return;
    }
    finish();
  }, [current, total, reviewing, answeredCount, goTo, finish]);

  const select = useCallback(
    (choiceId: string) => {
      if (!session || !question || answers[question.id] || finished) return;
      cancelAutoNext();

      const elapsed = Date.now() - shownAt.current;
      const known = question.correctOptionId;
      const local: AnswerRecord = {
        choiceId,
        at: Date.now(),
        ms: elapsed,
        isCorrect: known ? known === choiceId : false,
        correctChoiceId: known,
        explanation: question.explanation,
        reference: question.reference,
      };
      setAnswers((prev) => ({ ...prev, [question.id]: local }));
      if (known) haptic(local.isCorrect ? 'success' : 'error');

      // The server grades too, and its verdict is the one that counts — it
      // also files the mistake for spaced review. A retry has no server
      // session: it is the same questions again, already on record.
      if (session.id) {
        api
          .submitPracticeAnswer(session.id, question.id, choiceId, elapsed)
          .then((res) => {
            setAnswers((prev) => ({
              ...prev,
              [question.id]: {
                ...(prev[question.id] ?? local),
                choiceId,
                isCorrect: res.isCorrect,
                correctChoiceId: res.correctChoiceId || known,
                explanation: res.explanation?.trim() || question.explanation,
                reference: res.reference || question.reference,
              },
            }));
            if (!known) haptic(res.isCorrect ? 'success' : 'error');
          })
          .catch((err) => console.warn('practice: answer not saved', err));
      }

      // A right answer needs no reading: move on by itself, to the next
      // question still unanswered, or to the results when there is none.
      if (local.isCorrect && !reviewing) {
        const answered = new Set([...Object.keys(answers), question.id]);
        const order = [...questions.keys()].slice(current + 1).concat([...questions.keys()].slice(0, current));
        const next = order.find((i) => !answered.has(questions[i].id));
        autoNext.current = setTimeout(() => {
          autoNext.current = null;
          if (next === undefined) finishRef.current();
          else setCurrent(next);
        }, AUTO_NEXT_MS);
      }
    },
    [session, question, answers, finished, haptic, current, questions, reviewing],
  );

  // Keyboard: 1–9 or A–H to answer, arrows to move, Enter for next.
  useEffect(() => {
    if (!session || finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || confirmFinish) return;
      const q = questions[current];
      if (!q) return;
      const key = e.key.toLowerCase();
      if (key === 'i' && answers[q.id] && !answers[q.id].isCorrect) {
        setExplainOpen((o) => !o);
        return;
      }
      if (e.key === 'Escape' && explainOpen) {
        setExplainOpen(false);
        return;
      }
      let idx = -1;
      if (/^[1-9]$/.test(key)) idx = Number(key) - 1;
      else if (/^[a-h]$/.test(key)) idx = key.charCodeAt(0) - 97;
      if (idx >= 0 && idx < q.options.length) {
        select(q.options[idx].id);
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goTo(current - 1);
      } else if (e.key === 'Escape') {
        close();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, finished, questions, current, answers, explainOpen, confirmFinish, select, goNext, goTo, close]);

  if (!practiceRequest) return null;

  const { title, subtitle } = sessionTitle(practiceRequest);

  const navStates: NavCellState[] = questions.map((q) => {
    const a = answers[q.id];
    if (!a) return 'empty';
    return a.isCorrect ? 'correct' : 'wrong';
  });

  const optionState = (optionId: string): OptionState => {
    if (!answer) return 'idle';
    if (optionId === answer.correctChoiceId) return 'correct';
    if (optionId === answer.choiceId) return answer.isCorrect ? 'correct' : 'wrong';
    return 'dimmed';
  };

  const nextTestIndex = (() => {
    if (practiceRequest.kind === 'ticket') {
      const next = practiceRequest.ticketNumber + 1;
      return next <= ticketCount ? next : null;
    }
    if (practiceRequest.kind !== 'topic_test') return null;
    const topic = topics?.find((t) => t.category === practiceRequest.category);
    const next = practiceRequest.testIndex + 1;
    return topic && next <= topic.testCount ? next : null;
  })();

  return (
    <div className="fixed inset-0 z-50 bg-canvas flex flex-col">
      {/* Header */}
      <header className="shrink-0 frost border-b border-line safe-top">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4 pb-1.5`}>
          <div className="flex items-center gap-2 h-14">
            <IconButton label="Testdan chiqish" onClick={close} className="-ml-2">
              <X className="w-[22px] h-[22px]" />
            </IconButton>
            <div className="flex-1 min-w-0">
              <div className="type-title text-ink truncate">{title}</div>
              <div className="type-caption text-muted truncate tnum">
                {subtitle}
                {total > 0 && !finished ? ` · ${current + 1} / ${total}` : ''}
              </div>
            </div>
            {total > 0 && (
              <div className="flex items-center gap-1.5">
                {streak.current >= 3 && !finished && (
                  <span key={streak.current} className="animate-pop">
                    <Badge tone="warning" icon={<Flame className="w-3.5 h-3.5 fill-current" />}>
                      {streak.current}
                    </Badge>
                  </span>
                )}
                <Badge tone="success" icon={<Check className="w-3.5 h-3.5" strokeWidth={3} />}>
                  {correctCount}
                </Badge>
                <Badge tone="danger" icon={<X className="w-3.5 h-3.5" strokeWidth={3} />}>
                  {wrongCount}
                </Badge>
              </div>
            )}
          </div>

          {total > 0 && !finished && (
            <>
              <ProgressBar value={(answeredCount / total) * 100} size="sm" />
              <QuestionNavigator states={navStates} current={current} onJump={goTo} />
            </>
          )}
        </div>
      </header>

      {/* Body */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4 py-5 flex flex-col gap-4`}>
          {loadError ? (
            <div className="mt-12 flex flex-col items-center text-center gap-4">
              <span className="w-14 h-14 rounded-full bg-warning-tint text-warning-text flex items-center justify-center">
                <TriangleAlert className="w-7 h-7" />
              </span>
              <p className="type-body text-body max-w-xs">{loadError}</p>
              <div className="flex gap-2">
                <Button variant="secondary" size="md" onClick={close}>
                  Yopish
                </Button>
                <Button size="md" onClick={() => load(practiceRequest)}>
                  Qayta urinish
                </Button>
              </div>
            </div>
          ) : !session ? (
            <QuestionSkeleton />
          ) : finished ? (
            <ResultsView
              total={total}
              answered={answeredCount}
              correct={correctCount}
              bestStreak={streak.best}
              questions={questions}
              answers={answers}
              onReview={(i) => {
                setReviewing(true);
                setFinished(false);
                setCurrent(i);
              }}
              onRetry={() => startPractice({ ...practiceRequest })}
              onMistakes={
                wrongCount > 0
                  ? () => startPractice({ kind: 'retry', questions: questions.filter((q) => answers[q.id] && !answers[q.id].isCorrect) })
                  : undefined
              }
              onNextTest={
                !nextTestIndex
                  ? undefined
                  : practiceRequest.kind === 'ticket'
                    ? () => startPractice({ kind: 'ticket', ticketNumber: nextTestIndex })
                    : practiceRequest.kind === 'topic_test'
                      ? () => startPractice({ kind: 'topic_test', category: practiceRequest.category, testIndex: nextTestIndex })
                      : undefined
              }
              nextLabel={practiceRequest.kind === 'ticket' ? 'Keyingi bilet' : 'Keyingi test'}
              onClose={close}
            />
          ) : question ? (
            <div key={question.id} className="animate-rise-in">
              <QuestionLayout
                media={
                  question.imageUrl || question.videoUrl ? (
                    <QuestionMediaViewer imageUrl={question.imageUrl} videoUrl={question.videoUrl} revealVideo={Boolean(answer)} />
                  ) : null
                }
              >
                <div>
                  <div className="type-label text-muted mb-2 tnum">
                    Savol {current + 1}
                    {practiceRequest.kind !== 'topic_test' ? ` · ${categoryMeta(question.category).title}` : ''}
                  </div>
                  <h2 className="type-question text-ink whitespace-pre-line selectable">{question.text}</h2>
                </div>

                <div className="flex flex-col gap-2.5">
                  {question.options.map((opt, idx) => (
                    <OptionButton
                      key={opt.id}
                      index={idx}
                      text={opt.text}
                      state={optionState(opt.id)}
                      disabled={Boolean(answer)}
                      onClick={() => select(opt.id)}
                    />
                  ))}
                </div>

                {answer && (
                  <AnswerFeedback
                    isCorrect={answer.isCorrect}
                    correctLetter={(() => {
                      const i = question.options.findIndex((o) => o.id === answer.correctChoiceId);
                      return i >= 0 ? optionLetter(i) : undefined;
                    })()}
                    correctText={question.options.find((o) => o.id === answer.correctChoiceId)?.text}
                    explanation={answer.explanation}
                    reference={answer.reference}
                    open={explainOpen}
                    onOpenChange={setExplainOpen}
                    onNext={goNext}
                    nextLabel={current < total - 1 ? 'Keyingi savol' : reviewing ? 'Natijaga qaytish' : 'Testni yakunlash'}
                  />
                )}
              </QuestionLayout>
            </div>
          ) : null}
        </div>
      </div>

      {/* Footer */}
      {session && !finished && (
        <footer className="shrink-0 frost border-t border-line safe-bottom">
          <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4 pt-3 flex items-center gap-3`}>
            <IconButton label="Oldingi savol" tone="filled" size="lg" onClick={() => goTo(current - 1)} disabled={current === 0}>
              <ArrowLeft className="w-5 h-5" />
            </IconButton>
            <KeyHints />
            <Button
              className="flex-1 md:flex-none md:w-80"
              variant={current === total - 1 && !reviewing ? 'success' : answer || reviewing ? 'primary' : 'secondary'}
              onClick={goNext}
              icon={current === total - 1 && !reviewing ? <Check className="w-5 h-5" /> : undefined}
              trailing={current < total - 1 ? <ArrowRight className="w-5 h-5" /> : undefined}
            >
              {current < total - 1 ? (answer ? 'Keyingi savol' : "O'tkazib yuborish") : reviewing ? 'Natijaga qaytish' : 'Testni yakunlash'}
            </Button>
          </div>
        </footer>
      )}

      <BottomSheet
        isOpen={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        title="Testni yakunlaysizmi?"
        z="z-[70]"
        footer={
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setConfirmFinish(false);
                const firstEmpty = questions.findIndex((q) => !answers[q.id]);
                if (firstEmpty >= 0) goTo(firstEmpty);
              }}
            >
              Javobsizlarga
            </Button>
            <Button variant="success" className="flex-1" onClick={finish}>
              Yakunlash
            </Button>
          </div>
        }
      >
        <p className="type-body text-body">
          <span className="font-semibold text-ink tnum">{total - answeredCount} ta</span> savolga javob berilmagan. Ular natijaga xato sifatida emas,
          javobsiz deb hisoblanadi.
        </p>
      </BottomSheet>
    </div>
  );
}

// The current run of right answers, and the longest run in the session, in
// the order they were given.
function streaks(answers: Record<string, AnswerRecord>): { current: number; best: number } {
  let run = 0;
  let best = 0;
  for (const a of Object.values(answers).sort((x, y) => x.at - y.at)) {
    run = a.isCorrect ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current: run, best };
}

// Desktop keyboard shortcuts, in the footer where the hands already are.
export function KeyHints() {
  return (
    <div className="hidden lg:flex flex-1 items-center gap-3 type-caption text-faint">
      <span className="flex items-center gap-1">
        <Kbd>1</Kbd>–<Kbd>4</Kbd> javob
      </span>
      <span className="flex items-center gap-1">
        <Kbd>←</Kbd>
        <Kbd>→</Kbd> o&apos;tish
      </span>
      <span className="flex items-center gap-1">
        <Kbd>I</Kbd> izoh
      </span>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="min-w-6 h-6 px-1.5 rounded-md bg-surface shadow-card text-[12px] font-semibold text-body flex items-center justify-center">{children}</kbd>;
}

export function QuestionSkeleton() {
  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-4" aria-label="Yuklanmoqda">
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-5 w-24 !rounded-lg" />
      <Skeleton className="h-6 w-full !rounded-lg" />
      <Skeleton className="h-6 w-2/3 !rounded-lg" />
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full !rounded-btn" />
      ))}
    </div>
  );
}

interface ResultsViewProps {
  total: number;
  answered: number;
  correct: number;
  bestStreak: number;
  questions: Question[];
  answers: Record<string, AnswerRecord>;
  onReview: (index: number) => void;
  onRetry: () => void;
  onMistakes?: () => void;
  onNextTest?: () => void;
  nextLabel: string;
  onClose: () => void;
}

function ResultsView({
  total,
  answered,
  correct,
  bestStreak,
  questions,
  answers,
  onReview,
  onRetry,
  onMistakes,
  onNextTest,
  nextLabel,
  onClose,
}: ResultsViewProps) {
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  const examReady = total > 0 && correct / total >= EXAM_PASS_RATIO;
  const wrong = questions.map((q, i) => ({ q, i, a: answers[q.id] })).filter(({ a }) => a && !a.isCorrect);
  const skipped = total - answered;
  const times = Object.values(answers).map((a) => a.ms).filter((ms) => ms > 0);
  const avgSeconds = times.length ? Math.round(times.reduce((s, ms) => s + ms, 0) / times.length / 1000) : 0;

  // Mixed sessions (tickets, mistakes, random) span topics: show which ones
  // cost the points, weakest first.
  const byTopic = new Map<string, { correct: number; answered: number }>();
  for (const q of questions) {
    const a = answers[q.id];
    if (!a) continue;
    const row = byTopic.get(q.category) ?? { correct: 0, answered: 0 };
    row.answered++;
    if (a.isCorrect) row.correct++;
    byTopic.set(q.category, row);
  }
  const topicRows = [...byTopic.entries()]
    .map(([category, r]) => ({ category, ...r, ratio: r.correct / r.answered }))
    .sort((a, b) => a.ratio - b.ratio);

  const verdict = examReady
    ? { tone: 'success' as const, title: "Imtihon darajasida!", text: 'Shu natijani haqiqiy imtihonda ham ko\'rsatasiz. Davom eting.' }
    : percent >= 60
      ? { tone: 'warning' as const, title: 'Yaxshi, lekin hali emas', text: `Imtihonda ${EXAM_PASS_RULE} kerak. Xatolarni ko'rib chiqing.` }
      : { tone: 'danger' as const, title: "Mavzuni qayta ko'rib chiqing", text: "Har bir xato javobning rasmiy izohini o'qing va xatolarni qayta ishlang." };
  const ringColor = verdict.tone === 'success' ? '#16A34A' : verdict.tone === 'warning' ? '#D97706' : '#DC2626';

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col gap-6 pb-6 animate-rise-in">
      <Card float className="flex flex-col items-center text-center gap-4 !p-6">
        <ProgressRing
          progress={percent}
          size={132}
          strokeWidth={10}
          color={ringColor}
          label={
            <span className="flex flex-col items-center">
              <span className="text-[36px] leading-none font-bold tracking-[-0.04em] text-ink">
                {correct}
                <span className="text-[20px] text-muted">/{total}</span>
              </span>
              <span className="type-caption text-muted mt-1">{percent}%</span>
            </span>
          }
        />
        <div>
          <Badge tone={verdict.tone}>{examReady ? "O'tish bali" : `O'tish uchun ${Math.ceil(EXAM_PASS_RATIO * total)} ta`}</Badge>
          <h2 className="type-h1 text-ink mt-3">{verdict.title}</h2>
          <p className="type-body text-muted mt-1 max-w-sm">{verdict.text}</p>
        </div>
        <div className="w-full pt-4 border-t border-line">
          <StatStrip
            items={[
              { label: "To'g'ri", value: correct, tone: 'text-success-text' },
              { label: 'Xato', value: wrong.length, tone: wrong.length ? 'text-danger-text' : undefined },
              { label: 'Javobsiz', value: skipped },
              { label: 'Savolga', value: avgSeconds ? `${avgSeconds}s` : '—' },
            ]}
          />
        </div>
        {bestStreak >= 3 && (
          <Badge tone="warning" icon={<Flame className="w-3.5 h-3.5 fill-current" />}>
            Eng uzun seriya: {bestStreak} ta ketma-ket to&apos;g&apos;ri
          </Badge>
        )}
      </Card>

      <div className="flex flex-col gap-2.5">
        {onMistakes && (
          <Button block variant={onNextTest ? 'danger-soft' : 'primary'} icon={<Target className="w-5 h-5" />} onClick={onMistakes}>
            Xatolarni qayta ishlash · {wrong.length}
          </Button>
        )}
        {onNextTest && (
          <Button block onClick={onNextTest} trailing={<ArrowRight className="w-5 h-5" />}>
            {nextLabel}
          </Button>
        )}
        <div className="flex gap-2.5">
          <Button variant="secondary" className="flex-1" icon={<RotateCcw className="w-4 h-4" />} onClick={onRetry}>
            Qayta ishlash
          </Button>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Yopish
          </Button>
        </div>
      </div>

      {topicRows.length > 1 && (
        <section>
          <SectionHeader title="Mavzular kesimida" />
          <ListGroup>
            {topicRows.map((r) => {
              const meta = categoryMeta(r.category);
              const pct = Math.round(r.ratio * 100);
              return (
                <Row
                  key={r.category}
                  leading={<IconTile icon={meta.icon} color={meta.color} size={36} />}
                  title={<span className="block truncate">{meta.title}</span>}
                  subtitle={<ProgressBar value={pct} size="sm" tone={scoreTone(r.ratio)} className="mt-1.5" />}
                  trailing={
                    <span className="type-caption font-semibold text-body tnum shrink-0">
                      {r.correct}/{r.answered}
                    </span>
                  }
                />
              );
            })}
          </ListGroup>
        </section>
      )}

      {wrong.length > 0 && (
        <section>
          <SectionHeader title="Xato javoblar" />
          <ListGroup>
            {wrong.map(({ q, i }) => (
              <Row
                key={q.id}
                leading={
                  <span className="w-8 h-8 rounded-[10px] bg-danger-tint text-danger-text text-[13px] font-semibold tnum flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                }
                title={<span className="line-clamp-2 font-medium text-[15px]">{q.text}</span>}
                chevron
                onClick={() => onReview(i)}
              />
            ))}
          </ListGroup>
        </section>
      )}
    </div>
  );
}
