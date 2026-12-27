'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Flame, RotateCcw, Target, TriangleAlert, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api, ApiError } from '@/services/api';
import { categoryMeta } from '@/data/categories';
import { explainerFor, questionKey } from '@/lib/explainers';
import { QuestionMediaViewer } from '@/components/ui/QuestionMediaViewer';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Card, IconTile, ListGroup, ProgressBar, Row, SectionHeader, Skeleton, StatStrip } from '@/components/ui/Surface';
import { OptionButton, OptionList, OptionState, optionLetter } from '@/components/test/OptionButton';
import { QuestionNavigator, NavCellState } from '@/components/test/QuestionNavigator';
import { AnswerFeedback, WhyButton } from '@/components/test/ExplanationCard';
import { LessonBar } from '@/components/learning/LessonBar';
import { FirstNote } from '@/components/test/FirstNote';
import { AudioButton, VideoButton } from '@/components/test/ExplainerButtons';
import { useSpokenAudio } from '@/components/test/AudioExplanation';
import { BookmarkButton } from '@/components/test/BookmarkButton';
import { QuestionLayout, QuestionText, QUESTION_BODY_PAD, QUESTION_FOOTER, QUESTION_HEADER_ROW, QUESTION_PAGE_WIDTH } from '@/components/test/QuestionLayout';
import { QuestionPager, SwipeHint } from '@/components/test/QuestionPager';
import { studyMinutes } from '@/lib/goal';
import { lessonParts } from '@/lib/lesson';
import { sessionTitle } from '@/lib/practice';
import type { LessonStatus, OpenedExplainer, PracticeRequest, PracticeSession, Question } from '@/types';
import { EXAM_PASS_RATIO, examPassRule, scoreTone } from '@/lib/exam';
import { useT, type Lang, type TFunction } from '@/i18n';

// Long enough to see the green, short enough not to wait for it.
const AUTO_NEXT_MS = 800;

// May share a phone's bar with the two icons and "Why?", so its words can
// take two lines there.
const END_BUTTON = 'flex-1 min-w-0 !px-2 !text-[15px] !whitespace-normal leading-tight md:flex-none md:w-80 md:!text-base';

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

// The questions missed, once more, straight after the last one: each comes
// back until it is answered right. It is learning, not grading, so it stays
// on the device and never touches the score. Entries are copies with ids of
// their own, because the same question can be in the round several times.
interface RepeatRound {
  questions: Question[];
  answers: Record<string, AnswerRecord>;
}

// Today's lesson with the answers given in this part of it. Those given before
// it was left are in the server's count already.
function lessonNow(session: PracticeSession, answered: number): LessonStatus {
  const lesson = session.lesson!;
  return { ...lesson, answered: lesson.answered + answered - (session.given?.length ?? 0) };
}

export function PracticeScreen() {
  const { practiceRequest, closePractice, startPractice, topics, ticketCount, saved, setSaved, explainerAccess, setExplainerAccess, refreshAccess, premiumOpen, openPremium: showPremium, showToast } = useApp();
  const { haptic } = useTelegram();
  const { t, rich, lang } = useT();

  const [session, setSession] = useState<PracticeSession | null>(null);
  const [loadError, setLoadError] = useState<'empty' | 'failed' | 'gone' | null>(null);
  const [current, setCurrent] = useState(0);
  const [firstAnswers, setAnswers] = useState<Record<string, AnswerRecord>>({});
  const [repeat, setRepeat] = useState<RepeatRound | null>(null);
  const [repeated, setRepeated] = useState(false);
  const [finished, setFinished] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);
  const [explainerOpen, setExplainerOpen] = useState(false);
  // Explanations opened here, by language and question: a question that comes
  // back, in this test or the next, is still open.
  const [opened, setOpened] = useState<Record<string, OpenedExplainer>>({});
  // Which button is waiting for the server to open one.
  const [opening, setOpening] = useState<'audio' | 'video' | null>(null);
  const openingRef = useRef(false);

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
    setRepeat(null);
    setRepeated(false);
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
        setLoadError('empty');
        return;
      }
      setSession(s);
      if (s.given?.length) {
        // Left halfway: what was answered is there, and the next question
        // after the last one answered is open.
        const byId = new Map(s.questions.map((q) => [q.id, q]));
        const given = s.given.filter((a) => byId.has(a.questionId));
        setAnswers(
          Object.fromEntries(
            given.map((a) => {
              const q = byId.get(a.questionId)!;
              const at = Date.parse(a.answeredAt);
              return [
                a.questionId,
                { choiceId: a.selectedChoiceId, at, ms: a.elapsedMs, isCorrect: a.isCorrect, correctChoiceId: q.correctOptionId, explanation: q.explanation, reference: q.reference },
              ];
            }),
          ),
        );
        const last = given.reduce((x, y) => (Date.parse(y.answeredAt) >= Date.parse(x.answeredAt) ? y : x), given[0]);
        const from = s.questions.findIndex((q) => q.id === last?.questionId) + 1;
        const done = new Set(given.map((a) => a.questionId));
        const open = (q: Question) => !done.has(q.id);
        const next = s.questions.findIndex((q, i) => i >= from && open(q));
        setCurrent(Math.max(0, next >= 0 ? next : s.questions.findIndex(open)));
      }
    } catch (err) {
      if (seq !== loadSeq.current) return;
      console.warn('practice: start failed', err);
      setLoadError(request.resumeId && err instanceof ApiError && err.status === 404 ? 'gone' : 'failed');
    }
  }, []);

  useEffect(() => {
    if (!practiceRequest) return;
    // Loading the session is this effect's whole job.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(practiceRequest);
    return cancelAutoNext;
  }, [practiceRequest, load]);

  const questions = useMemo(() => repeat?.questions ?? session?.questions ?? [], [repeat, session]);
  const answers = repeat?.answers ?? firstAnswers;
  const total = questions.length;
  const question: Question | undefined = questions[current];
  const questionId = question?.id;

  // Each question starts its own clock, at the top of the page, with its
  // explanation closed.
  useEffect(() => {
    shownAt.current = Date.now();
    scrollRef.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExplainOpen(false);
    setExplainerOpen(false);
  }, [questionId, session]);

  const answer = question ? answers[question.id] : undefined;
  const isSaved = Boolean(question && saved?.some((q) => q.id === questionKey(question)));
  // Open before the answer too: hearing the rule first is a way to learn it.
  const explainer = explainerFor(question, question && opened[`${lang}:${questionKey(question)}`]);
  const locked = !explainer?.open && explainerAccess?.state === 'locked';
  const { player, element: audioElement } = useSpokenAudio(finished ? undefined : explainer?.audioUrl, () => showToast(t('explainer.failed')));
  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.values(answers).filter((a) => a.isCorrect).length;
  const wrongCount = answeredCount - correctCount;
  const streak = useMemo(() => streaks(answers), [answers]);

  // One voice at a time: the video has its own.
  const openExplainer = (open: boolean) => {
    cancelAutoNext();
    if (open) {
      player.pause();
      scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setExplainerOpen(open);
  };
  const openWhy = (open: boolean) => {
    if (open) setExplainerOpen(false);
    setExplainOpen(open);
  };
  const openPremium = () => {
    cancelAutoNext();
    haptic('light');
    player.pause();
    showPremium();
  };
  const shownId = useRef(questionId);
  useEffect(() => {
    shownId.current = questionId;
  }, [questionId]);

  // The addresses come from the server the first time, which counts the
  // question against the free ones. True when it is open and still on screen.
  const unlock = async (kind: 'audio' | 'video'): Promise<boolean> => {
    if (!question || !explainer || openingRef.current) return false;
    if (explainer.open) return true;
    if (locked) {
      openPremium();
      return false;
    }
    const key = questionKey(question);
    openingRef.current = true;
    setOpening(kind);
    try {
      const { access, ...urls } = await api.openExplainer(key);
      // At once, not batched: the player has to be on the page while the tap
      // still counts as a tap, or the phone will not let it speak.
      flushSync(() => {
        setOpened((all) => ({ ...all, [`${lang}:${key}`]: urls }));
        setExplainerAccess(access);
      });
      if (access.state !== 'premium') showToast(access.freeLeft > 0 ? t('explainer.left', { n: access.freeLeft }) : t('explainer.leftNone'));
      return shownId.current === question.id;
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        refreshAccess();
        openPremium();
      } else {
        console.warn('explainer: not opened', err);
        showToast(t('explainer.openFailed'));
      }
      return false;
    } finally {
      openingRef.current = false;
      setOpening(null);
    }
  };
  const onAudio = async () => {
    // After a right answer the next question is already on its way; asking
    // for the explanation is asking to stay.
    cancelAutoNext();
    if (!(await unlock('audio'))) return;
    setExplainerOpen(false);
    player.toggle();
  };
  const onVideo = async () => {
    cancelAutoNext();
    if (!(await unlock('video'))) return;
    setExplainOpen(false);
    openExplainer(!explainerOpen);
  };
  const freeNote =
    explainer?.open || explainerAccess?.state !== 'free' ? undefined : explainerAccess.daily ? t('explainer.freeDaily') : t('explainer.freeLeft', { n: explainerAccess.freeLeft });

  const markCompleted = useCallback(() => {
    if (!session?.id || repeat || completed.current || answeredCount === 0) return;
    completed.current = true;
    api.completePractice(session.id).catch((err) => {
      completed.current = false;
      console.warn('practice: complete failed', err);
    });
  }, [session, repeat, answeredCount]);

  // Every question answered, some of them wrong: those come back before the
  // results do. A test ended early goes straight to its results.
  const toRepeat = useMemo(
    () =>
      repeat || reviewing || answeredCount < total
        ? []
        : questions.flatMap((q) => {
            const a = answers[q.id];
            if (a.isCorrect || !a.correctChoiceId) return [];
            return [{ ...q, id: `${q.id}#again`, correctOptionId: a.correctChoiceId, explanation: a.explanation, reference: a.reference }];
          }),
    [repeat, reviewing, answeredCount, total, questions, answers],
  );

  const finish = useCallback(() => {
    cancelAutoNext();
    setConfirmFinish(false);
    markCompleted();
    setCurrent(0);
    if (toRepeat.length > 0) {
      setRepeat({ questions: toRepeat, answers: {} });
      return;
    }
    if (repeat) {
      setRepeated(answeredCount === total);
      setRepeat(null);
    }
    setFinished(true);
    setReviewing(false);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [markCompleted, toRepeat, repeat, answeredCount, total]);

  // The auto-advance timer outlives the render that set it; it must call the
  // finish of the moment it fires, which knows every answer given since.
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  const close = useCallback(() => {
    cancelAutoNext();
    const given = Object.values(firstAnswers);
    // Left halfway, it stays open to go on with; otherwise it is over.
    const halfway = given.length < questions.length && !finished && !reviewing;
    if (!halfway) markCompleted();
    closePractice({
      lesson: session?.lesson && lessonNow(session, given.length),
      test: session?.id
        ? { id: session.id, answeredCount: given.length, correctCount: given.filter((a) => a.isCorrect).length, over: !halfway || completed.current }
        : undefined,
    });
  }, [markCompleted, closePractice, session, firstAnswers, questions.length, finished, reviewing]);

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
    if (current < total - 1 && (reviewing || answeredCount < total)) {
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
      if (repeat) {
        setRepeat((r) => {
          if (!r) return r;
          // Missed again: it goes to the end of the round.
          const more = local.isCorrect ? [] : [{ ...question, id: `${question.id}+` }];
          return { questions: [...r.questions, ...more], answers: { ...r.answers, [question.id]: local } };
        });
      } else {
        setAnswers((prev) => ({ ...prev, [question.id]: local }));
      }
      if (known) haptic(local.isCorrect ? 'success' : 'error');

      // The server grades too, and its verdict is the one that counts — it
      // also files the mistake for spaced review. A retry has no server
      // session: it is the same questions again, already on record.
      if (session.id && !repeat) {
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
      // An explanation still playing is heard out, and so is a video still
      // loading; one that ended, failed or was paused is not.
      const video = explainerOpen ? scrollRef.current?.querySelector('video') : null;
      const watching = video && !video.ended && !video.error && !(video.paused && video.currentTime > 0);
      if (local.isCorrect && !reviewing && !player.playing && !watching && !openingRef.current) {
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
    [session, question, answers, finished, haptic, current, questions, reviewing, repeat, player.playing, explainerOpen],
  );

  // Keyboard: 1–9 or A–H to answer, arrows to move, Enter for next.
  useEffect(() => {
    if (!session || finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || confirmFinish || premiumOpen) return;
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
  }, [session, finished, questions, current, answers, explainOpen, confirmFinish, premiumOpen, select, goNext, goTo, close]);

  if (!practiceRequest) return null;

  // A lesson of several parts, and this is one of them (not an extra one after
  // the day's lesson was done).
  const lesson = session?.lesson && session.lesson.answered < session.lesson.target && lessonParts(session.lesson).total > 1 ? session.lesson : undefined;
  const { title, subtitle } = repeat
    ? { title: t('practice.repeatTitle'), subtitle: t('practice.repeatSubtitle') }
    : sessionTitle(practiceRequest, t, lang, lesson, finished);
  const lastStep = !reviewing && (current === total - 1 || answeredCount === total);
  const finishLabel = toRepeat.length > 0 ? t('practice.toRepeat') : t('practice.finishTest');

  // The middle of the bar: what ends the test, "Why?", both, or the hint.
  const ends = lastStep && (answeredCount === total || !repeat) ? 'finish' : reviewing && current === total - 1 ? 'back' : null;
  const why = Boolean(answer && !answer.isCorrect && answer.explanation);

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
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4`}>
          <div className={QUESTION_HEADER_ROW}>
            <IconButton label={t('practice.exitAria')} onClick={repeat ? finish : close} className="-ml-2">
              <X className="w-[22px] h-[22px]" />
            </IconButton>
            <div className="flex-1 min-w-0">
              <div className="type-title text-ink truncate">{title}</div>
              <div className="type-caption text-muted truncate tnum">
                {total > 0 && !finished ? `${current + 1} / ${total} · ` : ''}
                {subtitle}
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
              <ProgressBar value={(answeredCount / total) * 100} size="sm" className="hidden md:block" />
              <QuestionNavigator states={navStates} current={current} onJump={goTo} />
            </>
          )}
        </div>
      </header>

      {/* Body */}
      <div ref={scrollRef} data-question-scroll className="flex-1 overflow-y-auto overscroll-contain">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto ${QUESTION_BODY_PAD} flex flex-col gap-4`}>
          {loadError ? (
            <div className="mt-12 flex flex-col items-center text-center gap-4">
              <span className="w-14 h-14 rounded-full bg-warning-tint text-warning-text flex items-center justify-center">
                <TriangleAlert className="w-7 h-7" />
              </span>
              <p className="type-body text-body max-w-xs">{loadError === 'failed' ? t('practice.loadError') : loadError === 'gone' ? t('resume.gone') : practiceRequest.kind === 'mistakes' ? t('home.qa.noMistakesToast') : t('practice.empty')}</p>
              <div className="flex gap-2">
                <Button variant={loadError === 'failed' ? 'secondary' : 'primary'} size="md" onClick={close}>
                  {t('common.close')}
                </Button>
                {loadError === 'failed' && (
                  <Button size="md" onClick={() => load(practiceRequest)}>
                    {t('common.retry')}
                  </Button>
                )}
              </div>
            </div>
          ) : !session ? (
            <QuestionSkeleton />
          ) : finished ? (
            <ResultsView
              t={t}
              lang={lang}
              total={total}
              answered={answeredCount}
              correct={correctCount}
              bestStreak={streak.best}
              questions={questions}
              answers={answers}
              repeated={repeated}
              lesson={lesson && lessonNow(session, answeredCount)}
              onReview={(i) => {
                setReviewing(true);
                setFinished(false);
                setCurrent(i);
              }}
              // Mistakes answered here are not due any more, and which sign or group
              // of numbers it was is not known after going on: "again" is these same ones.
              onRetry={() =>
                startPractice(
                  practiceRequest.kind === 'mistakes' || (practiceRequest.kind === 'sign' && !practiceRequest.code) || (practiceRequest.kind === 'numbers' && !practiceRequest.group)
                    ? { kind: 'retry', questions }
                    : { ...practiceRequest, resumeId: undefined },
                )
              }
              onMistakes={
                wrongCount > 0 && !repeated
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
              nextLabel={practiceRequest.kind === 'ticket' ? t('practice.nextTicket') : t('practice.nextTest')}
              onClose={close}
            />
          ) : question ? (
            <QuestionPager index={current} onPrev={current > 0 ? () => goTo(current - 1) : undefined} onNext={goNext}>
              <QuestionLayout
                key={question.id}
                media={
                  question.imageUrl || explainer?.videoUrl ? (
                    <QuestionMediaViewer
                      imageUrl={question.imageUrl}
                      explainerUrl={explainer?.videoUrl}
                      explainerOpen={explainerOpen}
                      onExplainerEnd={() => setExplainerOpen(false)}
                    />
                  ) : null
                }
              >
                <QuestionText
                  eyebrow={`${t('common.questionN', { n: current + 1 })}${practiceRequest.kind !== 'topic_test' ? ` · ${categoryMeta(question.category, lang).title}` : ''}`}
                  action={
                    saved && (
                      <BookmarkButton
                        saved={isSaved}
                        onToggle={() =>
                          setSaved(
                            { id: questionKey(question), category: question.category, prompt: question.text, state: 'new', savedAt: new Date().toISOString() },
                            !isSaved,
                          )
                        }
                      />
                    )
                  }
                >
                  {question.text}
                </QuestionText>

                <OptionList>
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
                </OptionList>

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
                    audio={
                      explainer?.hasAudio
                        ? {
                            player,
                            onToggle: onAudio,
                            locked,
                            note: freeNote,
                          }
                        : undefined
                    }
                    open={explainOpen}
                    onOpenChange={openWhy}
                    onEnd={lastStep || (reviewing && current === total - 1) ? goNext : undefined}
                    endLabel={lastStep ? finishLabel : t('practice.backToResults')}
                  />
                )}
              </QuestionLayout>
            </QuestionPager>
          ) : null}
        </div>
      </div>

      {/* Footer */}
      {session && !finished && (
        <footer className="shrink-0 frost border-t border-line safe-bottom">
          {question && (
            <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto`}>
              <FirstNote questionId={question.id} why={why} audio={Boolean(explainer?.hasAudio)} video={Boolean(explainer?.hasVideo)} />
            </div>
          )}
          <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto ${QUESTION_FOOTER}`}>
            <span className="hidden md:contents">
              <IconButton label={t('common.prevQuestion')} tone="filled" size="lg" onClick={() => goTo(current - 1)} disabled={current === 0}>
                <ArrowLeft className="w-5 h-5" />
              </IconButton>
            </span>
            {/* Audio and video at the two ends, where the question has them. */}
            {explainer?.hasAudio && <AudioButton locked={locked} busy={opening === 'audio'} player={player} onClick={onAudio} />}
            <KeyHints />
            {why && <WhyButton look={!ends ? 'wide' : explainer ? 'tight' : undefined} onClick={() => openWhy(true)} />}
            {/* No "next" button: a swipe moves on. A right answer moves on by
                itself; a wrong one waits to be read. */}
            {ends === 'finish' ? (
              <Button
                className={END_BUTTON}
                // Loud only once there is nothing left to answer.
                variant={answeredCount < total ? 'secondary' : toRepeat.length > 0 ? 'primary' : 'success'}
                icon={
                  <span className={why && explainer ? 'hidden md:block' : 'shrink-0'}>
                    {toRepeat.length > 0 ? <RotateCcw className="w-5 h-5" /> : <Check className="w-5 h-5" />}
                  </span>
                }
                onClick={goNext}
              >
                {finishLabel}
              </Button>
            ) : ends === 'back' ? (
              <Button className={END_BUTTON} onClick={goNext}>
                {t('practice.backToResults')}
              </Button>
            ) : (
              !why && <SwipeHint />
            )}
            <span className="contents md:flex md:items-center md:gap-3 md:ml-auto">
              {explainer?.hasVideo && <VideoButton locked={locked} busy={opening === 'video'} open={explainerOpen} onClick={onVideo} />}
              {!ends && (
                <span className="hidden md:contents">
                  <IconButton label={t('common.nextQuestion')} tone="filled" size="lg" onClick={goNext}>
                    <ArrowRight className="w-5 h-5" />
                  </IconButton>
                </span>
              )}
            </span>
            {audioElement}
          </div>
        </footer>
      )}

      <BottomSheet
        isOpen={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        title={t('practice.confirmTitle')}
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
              {t('practice.toUnanswered')}
            </Button>
            <Button variant="success" className="flex-1" onClick={finish}>
              {t('practice.finish')}
            </Button>
          </div>
        }
      >
        <p className="type-body text-body">
          {rich(
            'practice.confirmText',
            { count: <span className="font-semibold text-ink tnum">{t('practice.confirmCount', { n: total - answeredCount })}</span> },
            total - answeredCount,
          )}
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
  const { t } = useT();
  return (
    <div className="hidden lg:flex flex-1 items-center gap-3 type-caption text-faint">
      <span className="flex items-center gap-1">
        <Kbd>1</Kbd>–<Kbd>4</Kbd> {t('practice.keyAnswer')}
      </span>
      <span className="flex items-center gap-1">
        <Kbd>←</Kbd>
        <Kbd>→</Kbd> {t('practice.keyMove')}
      </span>
      <span className="flex items-center gap-1">
        <Kbd>I</Kbd> {t('practice.keyExplain')}
      </span>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="min-w-6 h-6 px-1.5 rounded-md bg-surface shadow-card text-[12px] font-semibold text-body flex items-center justify-center">{children}</kbd>;
}

export function QuestionSkeleton() {
  const { t } = useT();
  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-4" aria-label={t('common.loadingAria')}>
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
  t: TFunction;
  lang: Lang;
  total: number;
  answered: number;
  correct: number;
  bestStreak: number;
  questions: Question[];
  answers: Record<string, AnswerRecord>;
  // The misses were worked through until each was answered right.
  repeated: boolean;
  // This was a part of a longer lesson: how far the lesson is now.
  lesson?: LessonStatus;
  onReview: (index: number) => void;
  onRetry: () => void;
  onMistakes?: () => void;
  onNextTest?: () => void;
  nextLabel: string;
  onClose: () => void;
}

// A part of the day's lesson is over: what is left of the day comes first, the
// score of the part after it.
function LessonPartCard({ t, lesson, stats }: { t: TFunction; lesson: LessonStatus; stats: React.ComponentProps<typeof StatStrip>['items'] }) {
  const parts = lessonParts(lesson);
  const min = studyMinutes(parts.next);
  const text = parts.done
    ? t('lesson.doneText')
    : parts.started
      ? t('lesson.partLeft', { n: parts.next })
      : t(parts.finished * 2 === parts.total ? 'lesson.half' : 'lesson.nextPart', { min });
  return (
    <Card float className="flex flex-col items-center text-center gap-5 !p-6">
      <LessonBar
        total={parts.total}
        finished={parts.finished}
        current={parts.started ? parts.current : undefined}
        label={t('lesson.barAria', { total: parts.total, done: parts.finished })}
      />
      <div>
        {parts.started ? (
          <Badge tone="brand">{t('lesson.partOf', { n: parts.current, total: parts.total })}</Badge>
        ) : (
          <Badge tone="success" icon={<Check className="w-3.5 h-3.5" strokeWidth={3} />}>
            {t('lesson.partDone', { n: parts.finished })}
          </Badge>
        )}
        <h2 className="type-display text-ink mt-3">{parts.done ? t('home.next.lessonDoneTitle') : t('lesson.left', { n: parts.left })}</h2>
        <p className="type-body text-muted mt-1 max-w-sm">{text}</p>
      </div>
      <div className="w-full pt-4 border-t border-line">
        <StatStrip items={stats} />
      </div>
    </Card>
  );
}

function LessonPartButtons({
  t,
  lesson,
  mistakes,
  onNext,
  onMistakes,
  onClose,
}: {
  t: TFunction;
  lesson: LessonStatus;
  mistakes: number;
  onNext: () => void;
  onMistakes?: () => void;
  onClose: () => void;
}) {
  const parts = lessonParts(lesson);
  return (
    <div className="flex flex-col gap-2.5">
      {!parts.done && (
        <Button block onClick={onNext} trailing={<ArrowRight className="w-5 h-5" />}>
          {t(parts.started ? 'lesson.continue' : 'lesson.start', { n: parts.current })}
        </Button>
      )}
      {onMistakes && (
        <Button block variant="danger-soft" icon={<Target className="w-5 h-5" />} onClick={onMistakes}>
          {t('practice.redoMistakes', { n: mistakes })}
        </Button>
      )}
      <Button block variant={parts.done ? 'primary' : 'secondary'} onClick={onClose}>
        {parts.done ? t('common.close') : t('lesson.later')}
      </Button>
    </div>
  );
}

function ResultsView({
  t,
  lang,
  total,
  answered,
  correct,
  bestStreak,
  questions,
  answers,
  repeated,
  lesson,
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
    ? { tone: 'success' as const, title: t('practice.verdictPassTitle'), text: t('practice.verdictPassText') }
    : percent >= 60
      ? { tone: 'warning' as const, title: t('practice.verdictCloseTitle'), text: t('practice.verdictCloseText', { rule: examPassRule(t) }) }
      : { tone: 'danger' as const, title: t('practice.verdictLowTitle'), text: t('practice.verdictLowText') };
  const stats = [
    { label: t('common.correct'), value: correct, tone: 'text-success-text' },
    { label: t('practice.statWrong'), value: wrong.length, tone: wrong.length ? 'text-danger-text' : undefined },
    ...(lesson && skipped === 0 ? [] : [{ label: t('practice.statSkipped'), value: skipped }]),
    { label: t('practice.statPace'), value: avgSeconds ? t('unit.seconds', { n: avgSeconds }) : '—' },
  ];
  const ringColor = verdict.tone === 'success' ? '#16A34A' : verdict.tone === 'warning' ? '#D97706' : '#DC2626';

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col gap-6 pb-6 animate-rise-in">
      {lesson ? (
        <LessonPartCard t={t} lesson={lesson} stats={stats} />
      ) : (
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
            <Badge tone={verdict.tone}>{examReady ? t('practice.passMark') : t('practice.toPass', { n: Math.ceil(EXAM_PASS_RATIO * total) })}</Badge>
            <h2 className="type-h1 text-ink mt-3">{verdict.title}</h2>
            <p className="type-body text-muted mt-1 max-w-sm">{verdict.text}</p>
          </div>
          <div className="w-full pt-4 border-t border-line">
            <StatStrip items={stats} />
          </div>
          {repeated && (
            <Badge tone="success" icon={<Check className="w-3.5 h-3.5" strokeWidth={3} />}>
              {t('practice.repeated')}
            </Badge>
          )}
          {bestStreak >= 3 && (
            <Badge tone="warning" icon={<Flame className="w-3.5 h-3.5 fill-current" />}>
              {t('practice.bestStreak', { n: bestStreak })}
            </Badge>
          )}
        </Card>
      )}

      {lesson ? (
        <LessonPartButtons t={t} lesson={lesson} onNext={onRetry} onMistakes={onMistakes} mistakes={wrong.length} onClose={onClose} />
      ) : (
        <div className="flex flex-col gap-2.5">
          {onMistakes && (
            <Button block variant={onNextTest ? 'danger-soft' : 'primary'} icon={<Target className="w-5 h-5" />} onClick={onMistakes}>
              {t('practice.redoMistakes', { n: wrong.length })}
            </Button>
          )}
          {onNextTest && (
            <Button block onClick={onNextTest} trailing={<ArrowRight className="w-5 h-5" />}>
              {nextLabel}
            </Button>
          )}
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" icon={<RotateCcw className="w-4 h-4" />} onClick={onRetry}>
              {t('practice.redo')}
            </Button>
            <Button variant="secondary" className="flex-1" onClick={onClose}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      )}

      {topicRows.length > 1 && (
        <section>
          <SectionHeader title={t('practice.byTopic')} />
          <ListGroup>
            {topicRows.map((r) => {
              const meta = categoryMeta(r.category, lang);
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
          <SectionHeader title={t('practice.wrongAnswers')} />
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
