'use client';

import React from 'react';
import { ArrowRight, Bot, Clock, FileCheck, Layers, ListChecks, Play, Signpost, Target, Ticket, TrendingDown } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { categoryMeta } from '@/data/categories';
import { ReadinessPlan } from '@/components/home/ReadinessPlan';
import { Page } from '@/components/common/DeviceWrapper';
import { Button } from '@/components/ui/Button';
import { Badge, BigStat, Card, IconTile, ListGroup, Notice, ProgressBar, Row, SectionHeader, Skeleton, StatStrip, type Tone } from '@/components/ui/Surface';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useSignDrillStats } from '@/hooks/useSignDrillStats';
import type { Dashboard, PracticeRequest, TopicSummary } from '@/types';
import { EXAM_PASS_PERCENT } from '@/lib/exam';

interface NextStep {
  eyebrow: string;
  tone: Tone;
  title: string;
  description: string;
  meta: string[];
  cta: string;
  request?: PracticeRequest;
  exam?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  color?: string;
}

// What the learner should do next, decided from their own numbers. Order:
// mistakes that are due for review come first, because spaced repetition only
// works if the review happens on time; then the weakest topic that still has
// unseen tests; then a full mock exam once everything has been covered.
function pickNextStep(dashboard: Dashboard | null, topics: TopicSummary[] | null): NextStep | null {
  if (!dashboard || !topics) return null;

  if (dashboard.dueMistakeCount > 0) {
    const n = dashboard.dueMistakeCount;
    return {
      eyebrow: 'Takrorlash vaqti',
      tone: 'danger',
      title: 'Xatolar ustida ishlash',
      description: `${n} ta savolda oldin xato qilgansiz. Ularni hozir takrorlash eng tez natija beradi.`,
      meta: [`${n} ta savol`, `~${Math.max(1, Math.round(n * 0.75))} daqiqa`],
      cta: 'Takrorlashni boshlash',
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
    const meta = categoryMeta(target.category);
    const isNew = target.completedTests === 0;
    return {
      eyebrow: isNew ? 'Yangi mavzu' : 'Davom ettirish',
      tone: 'brand',
      title: target.title || meta.title,
      description: isNew
        ? `${target.questionCount} ta savol, ${target.testCount} ta test. Birinchi testdan boshlang.`
        : `${target.testCount} ta testdan ${target.completedTests} tasi ishlangan. Navbatda ${testIndex}-test.`,
      meta: [`${testIndex}-test`, '20 savol', '~12 daqiqa'],
      cta: isNew ? 'Testni boshlash' : 'Davom etish',
      request: { kind: 'topic_test', category: target.category, testIndex },
      icon: meta.icon,
      color: meta.color,
    };
  }

  return {
    eyebrow: 'Barcha mavzular ishlangan',
    tone: 'success',
    title: 'Imtihonga tayyorlik sinovi',
    description: 'Haqiqiy imtihon formatida 20 ta savol. Natijangizni tekshiring.',
    meta: ['20 savol', '25 daqiqa'],
    cta: 'Imtihonni boshlash',
    exam: true,
    icon: FileCheck,
  };
}

function readinessBadge(score: number): { tone: Tone; label: string } {
  if (score >= 90) return { tone: 'success', label: 'Tayyor' };
  if (score >= 70) return { tone: 'brand', label: 'Yaxshi' };
  if (score >= 40) return { tone: 'warning', label: "O'rtacha" };
  return { tone: 'neutral', label: "Boshlang'ich" };
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Xayrli tun';
  if (h < 11) return 'Xayrli tong';
  if (h < 18) return 'Xayrli kun';
  return 'Xayrli kech';
}

export function HomeScreen() {
  const { setActiveTab, openStudy, startPractice, startSignDrill, dashboard, topics, tickets, loadError, refresh, showToast } = useApp();
  const { user } = useTelegram();
  const signStats = useSignDrillStats();
  const next = pickNextStep(dashboard, topics);

  const studied = (topics ?? []).filter((t) => t.questionCount > 0);
  // The syllabus has dozens of topics; home shows a handful, those already
  // under way first, and "Barchasi" leads to the rest.
  const homeTopics = [...studied].sort((a, b) => Number(b.completedTests > 0) - Number(a.completedTests > 0)).slice(0, 5);
  const totalTests = studied.reduce((s, t) => s + t.testCount, 0);
  const doneTests = studied.reduce((s, t) => s + t.completedTests, 0);
  const coverage = totalTests > 0 ? Math.round((doneTests / totalTests) * 100) : 0;
  const weak = (dashboard?.weakCategories ?? []).filter((w) => w.accuracyPercent < EXAM_PASS_PERCENT).slice(0, 3);

  const goal = dashboard?.dailyGoal;
  const goalPct = goal && goal.target > 0 ? Math.min(100, (goal.completed / goal.target) * 100) : 0;
  const badge = dashboard ? readinessBadge(dashboard.readinessScore) : null;

  return (
    <Page>
      {/* Greeting + today's goal */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="type-caption text-muted">{greeting()}</p>
          <h1 className="type-h1 sm:type-display text-ink">{user?.first_name ? `${user.first_name}, salom!` : 'Assalomu alaykum!'}</h1>
        </div>
        <button
          type="button"
          onClick={() => showToast(goal ? `Bugungi maqsad: ${goal.target} ta savol. ${goal.completed} tasi bajarildi.` : 'Maqsad yuklanmoqda')}
          className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-surface shadow-card pressable focus-ring cursor-pointer shrink-0"
          aria-label="Bugungi maqsad"
        >
          <ProgressRing progress={goalPct} size={36} strokeWidth={4} color={goalPct >= 100 ? '#16A34A' : '#2563EB'} showText={false} />
          <span className="text-left">
            <span className="block text-[15px] leading-5 font-semibold text-ink tnum">{goal ? `${goal.completed}/${goal.target}` : '—'}</span>
            <span className="block text-[11px] leading-3 text-muted">bugun</span>
          </span>
        </button>
      </div>

      {loadError && !dashboard && (
        <Notice action="Qayta urinish" onAction={refresh}>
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
                onClick={() => (next.exam ? setActiveTab('exam') : next.request && startPractice(next.request))}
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

        {/* Readiness — one big number */}
        <Card className="lg:col-span-2 flex flex-col gap-5">
          <BigStat
            label="Imtihonga tayyorlik"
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
          <ProgressBar value={dashboard?.readinessScore ?? 0} tone={badge?.tone === 'success' ? 'success' : 'brand'} />
          <StatStrip
            items={[
              { label: 'Aniqlik', value: dashboard ? `${dashboard.accuracyPercent}%` : '—' },
              { label: 'Qamrov', value: topics ? `${coverage}%` : '—' },
              { label: 'Imtihonlar', value: dashboard ? dashboard.completedMockExams : '—' },
            ]}
          />
        </Card>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <QuickAction icon={Layers} title="Mavzular" hint={topics ? `${doneTests}/${totalTests} test` : ' '} onClick={() => openStudy('topics')} />
        <QuickAction
          icon={Signpost}
          title="Belgilarni yodlash"
          hint={signStats ? (signStats.due > 0 ? `${signStats.due} ta takrorlash` : `${signStats.learned}/${signStats.total} o'rganildi`) : ' '}
          badge={signStats && signStats.due > 0 ? signStats.due : undefined}
          onClick={() => startSignDrill()}
        />
        <QuickAction
          icon={Target}
          title="Xatolarim"
          hint={dashboard ? (dashboard.dueMistakeCount > 0 ? `${dashboard.dueMistakeCount} ta takrorlash` : "Hozircha yo'q") : ' '}
          badge={dashboard?.dueMistakeCount || undefined}
          onClick={() =>
            dashboard?.dueMistakeCount
              ? startPractice({ kind: 'mistakes' })
              : showToast("Takrorlanadigan xato yo'q. Xato qilingan savollar ertasi kuni shu yerda paydo bo'ladi.")
          }
        />
        <QuickAction icon={Ticket} title="Biletlar" hint={tickets ? `${tickets.length} ta bilet` : ' '} onClick={() => openStudy('tickets')} />
      </div>

      {/* Weak spots: where the points are being lost */}
      {weak.length > 0 && (
        <section>
          <SectionHeader title="Zaif joylaringiz" />
          <ListGroup>
            {weak.map((w) => {
              const meta = categoryMeta(w.category);
              const title = topics?.find((t) => t.category === w.category)?.title || meta.title;
              return (
                <Row
                  key={w.category}
                  leading={<IconTile icon={TrendingDown} color={w.accuracyPercent < 60 ? '#DC2626' : '#D97706'} />}
                  title={title}
                  subtitle={w.dueMistakes > 0 ? `${w.dueMistakes} ta xato takrorlashni kutmoqda` : '20 ta aralash savol bilan mustahkamlang'}
                  trailing={<Badge tone={w.accuracyPercent < 60 ? 'danger' : 'warning'}>{w.accuracyPercent}%</Badge>}
                  chevron
                  onClick={() =>
                    startPractice(w.dueMistakes > 0 ? { kind: 'mistakes', category: w.category } : { kind: 'random', category: w.category })
                  }
                />
              );
            })}
          </ListGroup>
        </section>
      )}

      <ReadinessPlan dashboard={dashboard} topics={topics} />

      {/* Topic coverage */}
      {homeTopics.length > 0 && (
        <section>
          <SectionHeader title="Mavzular bo'yicha holat" action="Barchasi" onAction={() => openStudy('topics')} />
          <ListGroup>
            {homeTopics.map((t) => {
              const meta = categoryMeta(t.category);
              const pct = t.testCount > 0 ? Math.round((t.completedTests / t.testCount) * 100) : 0;
              return (
                <Row
                  key={t.category}
                  leading={<IconTile icon={meta.icon} color={meta.color} />}
                  title={<span className="block truncate">{t.title || meta.title}</span>}
                  subtitle={
                    <span className="flex items-center gap-3">
                      <ProgressBar value={pct} size="sm" className="max-w-32" />
                      <span className="shrink-0 tnum">
                        {t.completedTests}/{t.testCount} test{t.accuracyPercent > 0 ? ` · ${t.accuracyPercent}%` : ''}
                      </span>
                    </span>
                  }
                  chevron
                  onClick={() => startPractice({ kind: 'topic_test', category: t.category, testIndex: Math.min(t.completedTests + 1, t.testCount) })}
                />
              );
            })}
          </ListGroup>
        </section>
      )}

      <ListGroup>
        <Row
          leading={<IconTile icon={Bot} />}
          title="AI Ustoz"
          subtitle="Qoidalar bo'yicha savol-javob yordamchisi"
          trailing={<Badge tone="warning">Tez kunda</Badge>}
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
