'use client';

import React from 'react';
import { ArrowRight, Bot, Clock, FileCheck, Layers, ListChecks, Play, Signpost, Sparkles, Target, Ticket } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { categoryMeta, topicTitle } from '@/data/categories';
import { useT, type Lang, type TFunction } from '@/i18n';
import { ReadinessPlan } from '@/components/home/ReadinessPlan';
import { Page } from '@/components/common/DeviceWrapper';
import { Button } from '@/components/ui/Button';
import { Badge, BigStat, Card, IconTile, ListGroup, Notice, ProgressBar, Row, SectionHeader, Skeleton, StatStrip, type Tone } from '@/components/ui/Surface';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useSignDrillStats } from '@/hooks/useSignDrillStats';
import { MasteryMap, passVerdict } from '@/components/learning/MasteryMap';
import type { Dashboard, LearningProfile, PracticeRequest, TopicSummary } from '@/types';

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
function learningStep(learning: LearningProfile | null, dashboard: Dashboard | null, t: TFunction, lang: Lang): NextStep | null {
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
  return {
    eyebrow: t('home.next.lessonEyebrow'),
    tone: 'brand',
    title: t('home.next.lessonTitle'),
    description: t('home.next.lessonDesc', { reviews: due > 0 ? t('home.next.lessonReviews', { n: Math.min(due, 6) }) : '', focus }),
    meta: [t('unit.q', { n: 20 }), t('unit.minApprox', { n: 15 })],
    cta: t('home.next.lessonCta'),
    request: { kind: 'lesson' },
    icon: Sparkles,
  };
}

function readinessBadge(score: number, t: TFunction): { tone: Tone; label: string } {
  if (score >= 90) return { tone: 'success', label: t('level.ready') };
  if (score >= 70) return { tone: 'brand', label: t('level.good') };
  if (score >= 40) return { tone: 'warning', label: t('level.fair') };
  return { tone: 'neutral', label: t('level.beginner') };
}

function greeting(t: TFunction): string {
  const h = new Date().getHours();
  if (h < 5) return t('home.greet.night');
  if (h < 11) return t('home.greet.morning');
  if (h < 18) return t('home.greet.day');
  return t('home.greet.evening');
}

export function HomeScreen() {
  const { setActiveTab, openStudy, startPractice, startSignDrill, openDiagnostic, learning, dashboard, topics, tickets, loadError, refresh, showToast } = useApp();
  const { user } = useTelegram();
  const { t, lang } = useT();
  const signStats = useSignDrillStats();
  const next = learningStep(learning, dashboard, t, lang) ?? pickNextStep(dashboard, topics, t, lang);
  const pass = learning?.passProbability ?? null;
  const verdict = pass !== null ? passVerdict(pass, t) : null;
  const mapped = learning && learning.groups.some((g) => g.answered > 0);

  const studied = (topics ?? []).filter((t) => t.questionCount > 0);
  // The syllabus has dozens of topics; home shows a handful, those already
  // under way first, and "Barchasi" leads to the rest.
  const homeTopics = [...studied].sort((a, b) => Number(b.completedTests > 0) - Number(a.completedTests > 0)).slice(0, 5);
  const totalTests = studied.reduce((s, t) => s + t.testCount, 0);
  const doneTests = studied.reduce((s, t) => s + t.completedTests, 0);
  const coverage = totalTests > 0 ? Math.round((doneTests / totalTests) * 100) : 0;

  const goal = dashboard?.dailyGoal;
  const goalPct = goal && goal.target > 0 ? Math.min(100, (goal.completed / goal.target) * 100) : 0;
  const badge = dashboard ? readinessBadge(dashboard.readinessScore, t) : null;

  return (
    <Page>
      {/* Greeting + today's goal */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="type-caption text-muted">{greeting(t)}</p>
          <h1 className="type-h1 sm:type-display text-ink">{user?.first_name ? t('home.hello', { name: user.first_name }) : t('home.helloAnon')}</h1>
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

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-5">
        {/* Next step — the one thing to do now */}
        <Card float className="lg:col-span-3 flex flex-col gap-5 !p-5 sm:!p-6">
          {next ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <Badge tone={next.tone}>{next.eyebrow}</Badge>
                <IconTile icon={next.icon} color={next.color ?? '#2563EB'} size={44} />
              </div>
              <div className="-mt-2">
                <h2 className="type-display text-ink">{next.title}</h2>
                <p className="type-body text-muted mt-2 max-w-md">{next.description}</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 type-caption text-muted">
                {next.meta.map((m, i) => (
                  <span key={m} className="flex items-center gap-1.5">
                    {i === next.meta.length - 1 && m.startsWith('~') ? <Clock className="w-3.5 h-3.5" /> : <ListChecks className="w-3.5 h-3.5" />}
                    {m}
                  </span>
                ))}
              </div>
              <Button
                block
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

        {/* The one number: the chance of passing today, once it is known */}
        <Card className="lg:col-span-2 flex flex-col gap-5">
          {pass !== null && verdict ? (
            <BigStat
              label={t('learn.passChance')}
              value={
                <>
                  {Math.round(pass * 100)}
                  <span className="text-[32px] text-muted tracking-[-0.02em]">%</span>
                </>
              }
              badge={<Badge tone={verdict.tone}>{verdict.label}</Badge>}
            />
          ) : (
            <BigStat
              label={t('learn.readiness')}
              value={
                dashboard ? (
                  <>
                    {dashboard.readinessScore}
                    <span className="text-[32px] text-muted tracking-[-0.02em]">%</span>
                  </>
                ) : (
                  '—'
                )
              }
              badge={badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
            />
          )}
          <ProgressBar
            value={pass !== null ? pass * 100 : (dashboard?.readinessScore ?? 0)}
            tone={verdict?.tone === 'success' || badge?.tone === 'success' ? 'success' : 'brand'}
          />
          <StatStrip
            items={[
              { label: t('stat.accuracy'), value: dashboard ? `${dashboard.accuracyPercent}%` : '—' },
              { label: t('stat.coverage'), value: topics ? `${coverage}%` : '—' },
              { label: t('stat.exams'), value: dashboard ? dashboard.completedMockExams : '—' },
            ]}
          />
        </Card>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <QuickAction
          icon={Layers}
          title={t('study.topics')}
          hint={topics ? t('unit.testsFraction', { done: doneTests, total: totalTests }) : ' '}
          onClick={() => openStudy('topics')}
        />
        <QuickAction
          icon={Signpost}
          title={t('signs.drill')}
          hint={
            signStats
              ? signStats.due > 0
                ? t('unit.reviews', { n: signStats.due })
                : t('home.qa.signsLearned', { learned: signStats.learned, total: signStats.total })
              : ' '
          }
          badge={signStats && signStats.due > 0 ? signStats.due : undefined}
          onClick={() => startSignDrill()}
        />
        <QuickAction
          icon={Target}
          title={t('home.qa.mistakes')}
          hint={dashboard ? (dashboard.dueMistakeCount > 0 ? t('unit.reviews', { n: dashboard.dueMistakeCount }) : t('home.qa.none')) : ' '}
          badge={dashboard?.dueMistakeCount || undefined}
          onClick={() =>
            dashboard?.dueMistakeCount
              ? startPractice({ kind: 'mistakes' })
              : showToast(t('home.qa.noMistakesToast'))
          }
        />
        <QuickAction icon={Ticket} title={t('study.tickets')} hint={tickets ? t('unit.tickets', { n: tickets.length }) : ' '} onClick={() => openStudy('tickets')} />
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

      <ReadinessPlan dashboard={dashboard} topics={topics} />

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

function QuickAction({
  icon: Icon,
  title,
  hint,
  badge,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative p-4 bg-surface shadow-card rounded-card flex flex-col items-start gap-4 text-left pressable focus-ring cursor-pointer hover:shadow-float"
    >
      <span className="w-10 h-10 rounded-xl bg-surface-2 text-ink flex items-center justify-center">
        <Icon className="w-5 h-5" />
      </span>
      {badge ? (
        <span className="absolute top-4 right-4 min-w-6 h-6 px-1.5 rounded-full bg-danger text-white text-[12px] font-semibold tnum flex items-center justify-center">
          {badge}
        </span>
      ) : (
        <ArrowRight className="absolute top-5 right-4 w-4 h-4 text-faint opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
      )}
      <span className="min-w-0">
        <span className="block type-title text-ink">{title}</span>
        <span className="block type-caption text-muted min-h-[18px] truncate">{hint}</span>
      </span>
    </button>
  );
}
