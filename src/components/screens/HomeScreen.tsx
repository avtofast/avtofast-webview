'use client';

import React, { useSyncExternalStore } from 'react';
import { Bookmark, Bot, Clock, Copy, FileCheck, Gauge, Layers, ListChecks, Play, Signpost, Sparkles, Swords, Target, Ticket } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { DAILY, studyMinutes } from '@/lib/goal';
import { lessonParts } from '@/lib/lesson';
import { useTelegram } from '@/context/TelegramContext';
import { categoryMeta, topicTitle } from '@/data/categories';
import { useT, type Lang, type TFunction } from '@/i18n';
import { ReadinessPlan, ReadinessSummary } from '@/components/home/Readiness';
import { Page } from '@/components/common/DeviceWrapper';
import { Button } from '@/components/ui/Button';
import { Badge, Card, IconTile, ListGroup, Notice, ProgressBar, Row, SectionHeader, Skeleton, type Tone } from '@/components/ui/Surface';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useNumbers } from '@/hooks/useNumbers';
import { useSignDrillStats } from '@/hooks/useSignDrillStats';
import { LessonBar } from '@/components/learning/LessonBar';
import { HomeTour } from '@/components/onboarding/HomeTour';
import { SnowPlay } from '@/components/winter/SnowPlay';
import { MasteryMap } from '@/components/learning/MasteryMap';
import { NumbersView } from '@/components/screens/NumbersView';
import { SavedView } from '@/components/screens/SavedView';
import type { Dashboard, LearningProfile, PracticeRequest, TopicSummary, UnfinishedTest } from '@/types';

interface NextStep {
  eyebrow: string;
  tone: Tone;
  title: string;
  description: string;
  meta: string[];
  cta: string;
  request?: PracticeRequest;
  exam?: boolean;
  diagnostic?: boolean;
  // A lesson longer than one part: its parts, and the time it takes in all.
  parts?: ReturnType<typeof lessonParts>;
  time?: string;
  // The day's work is done: more is offered, not urged.
  quiet?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  color?: string;
}

// What the learner should do next, decided from their own numbers. Order:
// mistakes that are due for review come first, because spaced repetition only
// works if the review happens on time; then the weakest topic that still has
// unseen tests; then a full mock exam once everything has been covered.
function pickNextStep(dashboard: Dashboard | null, topics: TopicSummary[] | null, t: TFunction, lang: Lang): NextStep | null {
  if (!dashboard || !topics) return null;

  if (dashboard.dueMistakeCount > 0) {
    const n = dashboard.dueMistakeCount;
    return {
      eyebrow: t('home.next.mistakesEyebrow'),
      tone: 'danger',
      title: t('home.next.mistakesTitle'),
      description: t('home.next.mistakesDesc', { n }),
      meta: [t('unit.qTa', { n }), t('unit.minApprox', { n: Math.max(1, Math.round(n * 0.75)) })],
      cta: t('home.next.mistakesCta'),
      request: { kind: 'mistakes' },
      icon: Target,
    };
  }

  const open = topics.filter((t) => t.questionCount > 0 && t.completedTests < t.testCount);
  if (open.length > 0) {
    const weak = new Map(dashboard.weakCategories.map((w) => [w.category, w.accuracyPercent]));
    // Weakest studied topic first; topics never touched come after, in
    // syllabus order.
    const target =
      [...open].filter((t) => weak.has(t.category)).sort((a, b) => (weak.get(a.category) ?? 0) - (weak.get(b.category) ?? 0))[0] ??
      open[0];
    const testIndex = Math.min(target.completedTests + 1, target.testCount);
    const meta = categoryMeta(target.category, lang);
    const isNew = target.completedTests === 0;
    return {
      eyebrow: isNew ? t('home.next.newTopic') : t('home.next.continueTopic'),
      tone: 'brand',
      title: topicTitle(target.category, target.title, lang),
      description: isNew
        ? `${t('unit.qTa', { n: target.questionCount })}, ${t('unit.tests', { n: target.testCount })}. ${t('home.next.startFirst')}`
        : t('home.next.progress', { n: target.testCount, done: target.completedTests, next: testIndex }),
      meta: [t('unit.test', { n: testIndex }), t('unit.q', { n: 20 }), t('unit.minApprox', { n: 12 })],
      cta: isNew ? t('common.startTest') : t('common.continue'),
      request: { kind: 'topic_test', category: target.category, testIndex },
      icon: meta.icon,
      color: meta.color,
    };
  }

  return {
    eyebrow: t('home.next.allDone'),
    tone: 'success',
    title: t('home.next.examTitle'),
    description: t('home.next.examDesc'),
    meta: [t('unit.q', { n: 20 }), t('unit.min', { n: 25 })],
    cta: t('exam.start'),
    exam: true,
    icon: FileCheck,
  };
}

// With the learning engine: no placement test yet → take it; otherwise the
// day's lesson, which already carries the due reviews and weakest topics.
function learningStep(learning: LearningProfile | null, dashboard: Dashboard | null, halfway: UnfinishedTest | null | undefined, t: TFunction, lang: Lang): NextStep | null {
  if (!learning) return null;
  if (!learning.diagnostic) {
    return {
      eyebrow: t('home.next.firstStep'),
      tone: 'brand',
      title: t('home.next.diagTitle'),
      description: t('home.next.diagDesc'),
      meta: [t('unit.q', { n: 16 }), t('unit.minApprox', { n: 8 })],
      cta: t('home.next.diagCta'),
      diagnostic: true,
      icon: Target,
    };
  }
  const focus = learning.focus.map((f) => topicTitle(f.category, f.title, lang)).join(', ');
  const due = dashboard?.dueMistakeCount ?? 0;
  // As long as the learner's own daily goal, 20 questions at a time; up to
  // three in ten are reviews.
  const lesson = dashboard?.lesson ?? { answered: 0, target: 20, partSize: 20 };
  const parts = lessonParts(lesson);
  const long = parts.total > 1;
  const step = {
    eyebrow: t('home.next.lessonEyebrow'),
    meta: [t('unit.q', { n: parts.next }), t('unit.minApprox', { n: studyMinutes(parts.next) })],
    request: { kind: 'lesson' } as const,
    icon: Sparkles,
    parts: long ? parts : undefined,
    time: !long ? undefined : lesson.target === DAILY[2].questions ? t('goal.daily.60') : t('unit.min', { n: studyMinutes(lesson.target) }),
  };
  // Left halfway, today or before: the same questions go on.
  if (halfway) {
    const left = halfway.totalQuestions - halfway.answeredCount;
    return {
      ...step,
      tone: 'brand',
      title: t('lesson.left', { n: long && !parts.done ? parts.left : left }),
      description: t('lesson.halfway', { n: halfway.answeredCount }),
      meta: [t('unit.q', { n: left }), t('unit.minApprox', { n: studyMinutes(left) })],
      parts: long && !parts.done ? { ...parts, next: left } : undefined,
      cta: long && !parts.done ? t('lesson.continue', { n: parts.current }) : t('common.continue'),
    };
  }
  if (parts.done) {
    return {
      ...step,
      tone: 'success',
      title: t('home.next.lessonDoneTitle'),
      description: t('home.next.lessonDoneDesc'),
      cta: t('home.next.lessonMore', { n: parts.next }),
      quiet: true,
    };
  }
  const about = t('home.next.lessonDesc', { reviews: due > 0 ? t('home.next.lessonReviews', { n: Math.min(due, Math.round(parts.next * 0.3)) }) : '', focus });
  return {
    ...step,
    tone: 'brand',
    title: lesson.answered > 0 ? t('lesson.left', { n: parts.left }) : t('home.next.lessonTitle'),
    description: about.charAt(0).toUpperCase() + about.slice(1),
    cta: long ? t(parts.started ? 'lesson.continue' : 'lesson.start', { n: parts.current }) : parts.started ? t('common.continue') : t('home.next.lessonCta'),
  };
}

function greeting(t: TFunction, h: number): string {
  if (h < 5) return t('home.greet.night');
  if (h < 11) return t('home.greet.morning');
  if (h < 18) return t('home.greet.day');
  return t('home.greet.evening');
}

// The hour on the learner's own clock. The page is rendered ahead of time on a
// server in another time zone, so there it is unknown; a guess would not match
// what the browser renders.
const never = () => () => {};
const useLocalHour = () => useSyncExternalStore(never, () => new Date().getHours(), () => null);

// Holds a hint's line while its number is on the way.
const NBSP = '\u00a0';

export function HomeScreen() {
  const {
    setActiveTab,
    openStudy,
    startPractice,
    startSignDrill,
    startTwins,
    openBattle,
    openDiagnostic,
    setDailyTime,
    learning,
    dashboard,
    topics,
    tickets,
    saved,
    savedOpen,
    numbersOpen,
    openNumbers,
    closeNumbers,
    unfinished,
    openSaved,
    closeSaved,
    loadError,
    refresh,
    showToast,
  } = useApp();
  const { user } = useTelegram();
  const { t, lang } = useT();
  const { groups: numbers } = useNumbers();
  const signStats = useSignDrillStats();
  const hour = useLocalHour();
  const next = learningStep(learning, dashboard, unfinished?.lesson, t, lang) ?? pickNextStep(dashboard, topics, t, lang);
  const mapped = learning && learning.groups.some((g) => g.answered > 0);

  const studied = (topics ?? []).filter((t) => t.questionCount > 0);
  // The syllabus has dozens of topics; home shows a handful, those already
  // under way first, and "Barchasi" leads to the rest.
  const homeTopics = [...studied].sort((a, b) => Number(b.completedTests > 0) - Number(a.completedTests > 0)).slice(0, 5);
  const totalTests = studied.reduce((s, t) => s + t.testCount, 0);
  const doneTests = studied.reduce((s, t) => s + t.completedTests, 0);

  const goal = dashboard?.dailyGoal;
  const goalPct = goal && goal.target > 0 ? Math.min(100, (goal.completed / goal.target) * 100) : 0;
  const reviewMistakes = () => {
    // Before the numbers are here there is nothing true to say.
    if (!dashboard) return;
    if (dashboard.dueMistakeCount > 0) startPractice({ kind: 'mistakes' });
    else showToast(t('home.qa.noMistakesToast'));
  };

  const numberCount = numbers?.reduce((n, g) => n + g.questionCount, 0);

  if (savedOpen) return <SavedView saved={saved} onBack={closeSaved} />;
  if (numbersOpen) return <NumbersView onBack={closeNumbers} />;

  return (
    <Page>
      <HomeTour ready={!!dashboard && !!next} />

      {/* Greeting + today's goal */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="type-caption text-muted">{hour === null ? '\u00a0' : greeting(t, hour)}</p>
          <h1 className="type-title sm:type-display text-ink truncate">{user?.first_name ? t('home.hello', { name: user.first_name }) : t('home.helloAnon')}</h1>
        </div>
        <button
          type="button"
          onClick={() => showToast(goal ? t('home.goalToast', { n: goal.target, done: goal.completed }) : t('home.goalLoading'))}
          className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-surface shadow-card pressable focus-ring cursor-pointer shrink-0"
          aria-label={t('home.goalAria')}
        >
          <ProgressRing progress={goalPct} size={36} strokeWidth={4} color={goalPct >= 100 ? '#16A34A' : '#2563EB'} showText={false} />
          <span className="text-left">
            <span className="block text-[15px] leading-5 font-semibold text-ink tnum">{goal ? `${goal.completed}/${goal.target}` : '—'}</span>
            <span className="block text-[11px] leading-3 text-muted">{t('home.today')}</span>
          </span>
        </button>
      </div>

      {loadError && !dashboard && (
        <Notice action={t('common.retry')} onAction={refresh}>
          {loadError}
        </Notice>
      )}

      <div className="relative grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-5">
        {/* Lies on the two cards below, so only once both are there */}
        <SnowPlay ready={!!dashboard && !!next} />
        {/* The one number, first */}
        <ReadinessSummary className="lg:col-span-2" dashboard={dashboard} learning={learning} />

        {/* Next step — the one thing to do now */}
        <Card float data-snow-ledge data-tour="next" className="lg:col-span-3 flex flex-col gap-3 sm:gap-5 !p-5 sm:!p-6">
          {next ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <Badge tone={next.tone}>{next.eyebrow}</Badge>
                {next.time ? (
                  <span className="type-caption leading-6 text-muted tnum">{next.time}</span>
                ) : (
                  <span className="hidden sm:block">
                    <IconTile icon={next.icon} color={next.color ?? '#2563EB'} size={44} />
                  </span>
                )}
              </div>
              <div className={next.time ? '' : 'sm:-mt-2'}>
                <h2 className="type-h1 sm:type-display text-ink">{next.title}</h2>
                <p className="type-body text-muted mt-1 sm:mt-2 max-w-md">{next.description}</p>
              </div>
              {next.parts ? (
                <div className="flex flex-col gap-2">
                  <LessonBar
                    total={next.parts.total}
                    finished={next.parts.finished}
                    current={next.parts.current}
                    label={t('lesson.barAria', { total: next.parts.total, done: next.parts.finished })}
                  />
                  {!next.parts.done && (
                    <div className="flex justify-between gap-3 type-caption tnum">
                      <span className="font-semibold text-ink">{t('lesson.partOf', { n: next.parts.current, total: next.parts.total })}</span>
                      <span className="text-muted">{t('lesson.partMeta', { n: next.parts.next, min: studyMinutes(next.parts.next) })}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 type-caption text-muted">
                  {next.meta.map((m, i) => (
                    <span key={m} className="flex items-center gap-1.5">
                      {i === next.meta.length - 1 && m.startsWith('~') ? <Clock className="w-3.5 h-3.5" /> : <ListChecks className="w-3.5 h-3.5" />}
                      {m}
                    </span>
                  ))}
                </div>
              )}
              <Button
                block
                variant={next.quiet ? 'secondary' : 'primary'}
                className="sm:w-auto sm:self-start sm:px-7 mt-auto"
                icon={<Play className="w-[18px] h-[18px] fill-current" />}
                onClick={() => (next.diagnostic ? openDiagnostic() : next.exam ? setActiveTab('exam') : next.request && startPractice(next.request))}
              >
                {next.cta}
              </Button>
            </>
          ) : (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-6 w-28 !rounded-full" />
              <Skeleton className="h-9 w-3/4 !rounded-xl" />
              <Skeleton className="h-4 w-1/2 !rounded-lg" />
              <Skeleton className="h-[52px] w-full !rounded-btn mt-4" />
            </div>
          )}
        </Card>

        {/* Every way to practise, close to the top: what is the learner's own
            first, then the whole bank. */}
        <Card className="lg:col-span-5 grid grid-cols-3 md:grid-cols-6 !px-1.5 !py-1">
          <Tool
            tour="mistakes"
            icon={Target}
            color="#DC2626"
            title={t('home.qa.mistakes')}
            hint={dashboard ? (dashboard.dueMistakeCount > 0 ? t('unit.qTa', { n: dashboard.dueMistakeCount }) : t('home.qa.none')) : NBSP}
            badge={dashboard?.dueMistakeCount || undefined}
            onClick={reviewMistakes}
          />
          <Tool
            icon={Bookmark}
            color="#2563EB"
            title={t('saved.title')}
            hint={saved ? (saved.length > 0 ? t('unit.qTa', { n: saved.length }) : t('home.qa.none')) : NBSP}
            onClick={openSaved}
          />
          <Tool
            icon={Copy}
            color="#7C3AED"
            title={t('home.qa.twins')}
            hint={learning?.twinPairCount ? t('unit.pairs', { n: learning.twinPairCount }) : NBSP}
            onClick={startTwins}
          />
          <Tool
            icon={Layers}
            title={t('study.topics')}
            hint={topics ? t('unit.testsFraction', { done: doneTests, total: totalTests }) : NBSP}
            onClick={() => openStudy('topics')}
          />
          <Tool icon={Ticket} title={t('study.tickets')} hint={tickets ? t('unit.tickets', { n: tickets.length }) : NBSP} onClick={() => openStudy('tickets')} />
          <Tool
            icon={Signpost}
            title={t('study.signs')}
            hint={signStats ? (signStats.due > 0 ? t('unit.reviewsShort', { n: signStats.due }) : `${signStats.learned}/${signStats.total}`) : NBSP}
            badge={signStats && signStats.due > 0 ? signStats.due : undefined}
            onClick={() => startSignDrill()}
          />
          <div className="col-span-full border-t border-line mx-1.5 pt-1 mt-1">
            <Row
              leading={<IconTile icon={Gauge} color="#D97706" size={44} />}
              title={t('numbers.title')}
              subtitle={numberCount ? t('home.qa.numbers', { n: numberCount }) : NBSP}
              chevron
              onClick={openNumbers}
              className="!px-2.5 !py-2.5 rounded-card"
            />
            <Row
              leading={<IconTile icon={Swords} color="#1D3FA8" size={44} />}
              title={t('battle.title')}
              subtitle={t('home.qa.battle')}
              chevron
              onClick={openBattle}
              className="!px-2.5 !py-2.5 rounded-card"
            />
          </div>
        </Card>

        {/* What moves the number, and when it is there */}
        <ReadinessPlan
          className="lg:col-span-5"
          dashboard={dashboard}
          topics={topics}
          learning={learning}
          onTopics={() => openStudy('topics')}
          onExam={() => setActiveTab('exam')}
          onDaily={setDailyTime}
        />
      </div>

      {/* Knowledge map: every group, weakest first; a tap practises its weakest topic */}
      {mapped && (
        <section>
          <SectionHeader title={t('home.map')} />
          <MasteryMap
            groups={learning!.groups}
            sort
            onSelect={(g) => {
              const weakest = learning!.topics.filter((t) => t.group === g.key).sort((x, y) => x.mastery - y.mastery)[0];
              if (weakest) startPractice({ kind: 'random', category: weakest.category });
            }}
          />
        </section>
      )}

      {/* Topic coverage */}
      {homeTopics.length > 0 && (
        <section>
          <SectionHeader title={t('home.topics')} action={t('common.all')} onAction={() => openStudy('topics')} />
          <ListGroup>
            {homeTopics.map((topic) => {
              const meta = categoryMeta(topic.category, lang);
              const pct = topic.testCount > 0 ? Math.round((topic.completedTests / topic.testCount) * 100) : 0;
              return (
                <Row
                  key={topic.category}
                  leading={<IconTile icon={meta.icon} color={meta.color} />}
                  title={<span className="block truncate">{topicTitle(topic.category, topic.title, lang)}</span>}
                  subtitle={
                    <span className="flex items-center gap-3">
                      <ProgressBar value={pct} size="sm" className="max-w-32" />
                      <span className="shrink-0 tnum">
                        {t('unit.testsFraction', { done: topic.completedTests, total: topic.testCount })}
                        {topic.accuracyPercent > 0 ? ` · ${topic.accuracyPercent}%` : ''}
                      </span>
                    </span>
                  }
                  chevron
                  onClick={() =>
                    startPractice({ kind: 'topic_test', category: topic.category, testIndex: Math.min(topic.completedTests + 1, topic.testCount) })
                  }
                />
              );
            })}
          </ListGroup>
        </section>
      )}

      <ListGroup>
        <Row
          leading={<IconTile icon={Bot} />}
          title={t('ai.title')}
          subtitle={t('home.aiSubtitle')}
          trailing={<Badge tone="warning">{t('common.soon')}</Badge>}
          onClick={() => setActiveTab('ai')}
        />
      </ListGroup>
    </Page>
  );
}

// One way to practise: an icon, its name and where the learner stands.
function Tool({
  icon,
  color,
  title,
  hint,
  badge,
  tour,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  color?: string;
  title: string;
  hint: string;
  badge?: number;
  tour?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-tour={tour}
      className="min-w-0 flex flex-col items-center gap-2 pt-3.5 pb-3 rounded-card text-center pressable focus-ring cursor-pointer hover:bg-surface-2/60"
    >
      <span className="relative">
        <IconTile icon={icon} color={color} size={44} />
        {badge ? (
          <span className="absolute -top-1.5 -right-2 min-w-[22px] h-[22px] px-1.5 rounded-full bg-danger text-white text-[12px] font-semibold tnum ring-2 ring-surface flex items-center justify-center">
            {badge}
          </span>
        ) : null}
      </span>
      <span className="w-full min-w-0">
        <span className="block text-[13px] min-[360px]:text-[14px] leading-[18px] font-semibold text-ink truncate">{title}</span>
        <span className="block text-[12px] leading-4 text-muted tnum truncate mt-px">{hint}</span>
      </span>
    </button>
  );
}
