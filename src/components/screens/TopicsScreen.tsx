'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookOpenText, Check, Play, Shuffle, Target } from 'lucide-react';
import { useApp, StudyView } from '@/context/AppContext';
import { TicketsView } from '@/components/screens/TicketsView';
import { SignsView } from '@/components/screens/SignsView';
import { api } from '@/services/api';
import { categoryMeta, TOPIC_GROUPS } from '@/data/categories';
import { Page } from '@/components/common/DeviceWrapper';
import { Button } from '@/components/ui/Button';
import { Badge, Card, IconTile, ListGroup, Notice, PageHeader, ProgressBar, Row, SearchField, Segmented, Skeleton } from '@/components/ui/Surface';
import { ProgressRing } from '@/components/ui/ProgressRing';
import type { TopicSummary, TopicTest } from '@/types';
import { scoreTone } from '@/lib/exam';

export function TopicsScreen() {
  const { topics, tickets, loadError, refresh, practiceRequest, studyView, openStudy } = useApp();
  const [query, setQuery] = useState('');
  const [openCategory, setOpenCategory] = useState<string | null>(null);

  const open = topics?.find((t) => t.category === openCategory);
  if (open) {
    return <TopicDetail topic={open} onBack={() => setOpenCategory(null)} reloadKey={practiceRequest} />;
  }

  if (studyView === 'signs') {
    return (
      <Page>
        <StudySwitch view={studyView} onChange={openStudy} />
        <PageHeader title="Yo'l belgilari" subtitle="Har bir belgining rasmiy ta'rifi (YHQ 1-ilova) va unga oid savollar." />
        <SignsView />
      </Page>
    );
  }

  if (studyView === 'tickets') {
    return (
      <Page>
        <StudySwitch view={studyView} onChange={openStudy} />
        <PageHeader
          title="Imtihon biletlari"
          subtitle={
            tickets
              ? `${tickets.length} ta bilet, har birida 20 tagacha savol — imtihon markazlaridagi tartibda, barcha mavzular aralash.`
              : 'Biletlar yuklanmoqda…'
          }
        />
        <TicketsView />
      </Page>
    );
  }

  const q = query.trim().toLowerCase();
  const visible = (topics ?? []).filter((t) => {
    if (!q) return true;
    const meta = categoryMeta(t.category);
    return [t.title || meta.title, t.groupTitle, t.source ?? meta.description].some((s) => s?.toLowerCase().includes(q));
  });
  // Topics arrive in syllabus order; grouping keeps that order within each
  // heading, and headings follow the order of their first topic.
  const groups: { key: string; title: string; topics: TopicSummary[] }[] = [];
  for (const t of visible) {
    let g = groups.find((x) => x.key === t.group);
    if (!g) {
      g = { key: t.group, title: t.groupTitle || TOPIC_GROUPS[t.group]?.title || t.group, topics: [] };
      groups.push(g);
    }
    g.topics.push(t);
  }
  const totalQuestions = (topics ?? []).reduce((sum, t) => sum + t.questionCount, 0);
  const topicCount = (topics ?? []).length;

  return (
    <Page>
      <StudySwitch view={studyView} onChange={openStudy} />
      <PageHeader
        title="Mavzular"
        subtitle={
          topics
            ? `${totalQuestions} ta savol Yo'l harakati qoidalari bo'yicha ${topicCount} ta mavzuga bo'lingan. Har bir test — 20 ta savol.`
            : 'Mavzular yuklanmoqda…'
        }
      >
        <SearchField value={query} onChange={setQuery} placeholder="Mavzuni qidirish…" />
      </PageHeader>

      {loadError && !topics && (
        <Notice action="Qayta urinish" onAction={refresh}>
          {loadError}
        </Notice>
      )}

      {!topics && !loadError && (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      )}

      {topics && groups.length === 0 && <p className="type-body text-muted text-center py-6">&ldquo;{query}&rdquo; bo&apos;yicha mavzu topilmadi.</p>}

      {groups.map((group) => {
        const meta = TOPIC_GROUPS[group.key];
        const Icon = meta?.icon ?? BookOpenText;
        const color = meta?.color ?? '#64748B';
        const questions = group.topics.reduce((s, t) => s + t.questionCount, 0);
        const tests = group.topics.reduce((s, t) => s + t.testCount, 0);
        const done = group.topics.reduce((s, t) => s + t.completedTests, 0);
        return (
          <section key={group.key} className="flex flex-col gap-3">
            <div className="flex items-center gap-3 px-1">
              <IconTile icon={Icon} color={color} size={36} />
              <div className="flex-1 min-w-0">
                <h2 className="type-h2 text-ink">{group.title}</h2>
                <p className="type-caption text-muted tnum">
                  {group.topics.length} mavzu · {questions} savol
                </p>
              </div>
              {tests > 0 && (
                <span className="type-caption font-semibold text-body tnum">
                  {done}/{tests}
                </span>
              )}
            </div>
            <ListGroup>
              {group.topics.map((topic) => (
                <TopicRow key={topic.category} topic={topic} color={color} onOpen={() => setOpenCategory(topic.category)} />
              ))}
            </ListGroup>
          </section>
        );
      })}
    </Page>
  );
}

function TopicRow({ topic, color, onOpen }: { topic: TopicSummary; color: string; onOpen: () => void }) {
  const meta = categoryMeta(topic.category);
  const coverage = topic.testCount > 0 ? Math.round((topic.completedTests / topic.testCount) * 100) : 0;
  const empty = topic.questionCount === 0;
  const source = topic.source ?? meta.description;
  const complete = !empty && topic.completedTests >= topic.testCount;

  return (
    <Row
      onClick={onOpen}
      disabled={empty}
      title={topic.title || meta.title}
      subtitle={
        <span className="flex flex-wrap gap-x-2 tnum">
          {source && <span>{source}</span>}
          <span>{empty ? "savollar tez orada qo'shiladi" : `${topic.questionCount} savol · ${topic.completedTests}/${topic.testCount} test`}</span>
        </span>
      }
      trailing={
        <>
          {topic.dueMistakes > 0 && <Badge tone="danger">{topic.dueMistakes} xato</Badge>}
          {!empty &&
            (complete ? (
              <span className="w-9 h-9 rounded-full bg-success-tint text-success-text flex items-center justify-center shrink-0">
                <Check className="w-[18px] h-[18px]" strokeWidth={2.6} />
              </span>
            ) : (
              <ProgressRing progress={coverage} size={36} strokeWidth={3.5} color={color} textClassName="text-[10px] font-semibold" />
            ))}
        </>
      }
      chevron={!empty}
    />
  );
}

function TopicDetail({ topic, onBack, reloadKey }: { topic: TopicSummary; onBack: () => void; reloadKey: unknown }) {
  const { startPractice } = useApp();
  const [tests, setTests] = useState<TopicTest[] | null>(null);
  const [error, setError] = useState(false);
  const meta = categoryMeta(topic.category);

  // Reloaded whenever a practice session closes (reloadKey goes back to
  // null), so the score just earned shows on its test.
  useEffect(() => {
    if (reloadKey) return;
    let cancelled = false;
    api
      .getTopicTests(topic.category)
      .then((t) => {
        if (!cancelled) setTests(t);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [topic.category, reloadKey]);

  const nextTest = tests?.find((t) => t.bestCorrect === undefined || t.bestCorrect === null) ?? null;
  const coverage = topic.testCount > 0 ? Math.round((topic.completedTests / topic.testCount) * 100) : 0;

  return (
    <Page>
      <button
        type="button"
        onClick={onBack}
        className="self-start -ml-1 flex items-center gap-1.5 h-9 pl-2 pr-3 rounded-full type-caption font-semibold text-body hover:bg-surface-2 pressable focus-ring cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Mavzular
      </button>

      <Card float className="flex flex-col gap-5 !p-5 sm:!p-6">
        <div className="flex items-start gap-4">
          <IconTile icon={meta.icon} color={meta.color} size={52} />
          <div className="flex-1 min-w-0">
            <div className="type-label text-muted">{topic.groupTitle || meta.group}</div>
            <h1 className="type-h1 text-ink mt-1">{topic.title || meta.title}</h1>
            {(topic.source ?? meta.description) && <p className="type-caption text-muted mt-1">{topic.source ?? meta.description}</p>}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between type-caption text-muted mb-2 tnum">
            <span>
              {topic.completedTests}/{topic.testCount} test ishlangan · {topic.questionCount} savol
            </span>
            {topic.accuracyPercent > 0 && <span className="font-semibold text-body">{topic.accuracyPercent}% aniqlik</span>}
          </div>
          <ProgressBar value={coverage} />
        </div>

        {nextTest && (
          <Button
            block
            className="sm:w-auto sm:self-start sm:px-7"
            icon={<Play className="w-[18px] h-[18px] fill-current" />}
            onClick={() => startPractice({ kind: 'topic_test', category: topic.category, testIndex: nextTest.index })}
          >
            {nextTest.index}-testni boshlash
          </Button>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" icon={<Shuffle className="w-[18px] h-[18px]" />} onClick={() => startPractice({ kind: 'random', category: topic.category })}>
          Aralash 20 ta
        </Button>
        <Button
          variant={topic.dueMistakes > 0 ? 'danger-soft' : 'secondary'}
          disabled={topic.dueMistakes === 0}
          icon={<Target className="w-[18px] h-[18px]" />}
          onClick={() => startPractice({ kind: 'mistakes', category: topic.category })}
        >
          Xatolar · {topic.dueMistakes}
        </Button>
      </div>

      {error && <Notice>Testlar ro&apos;yxatini yuklab bo&apos;lmadi.</Notice>}

      {!tests && !error && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {tests && (
        <section className="flex flex-col gap-3">
          <h2 className="type-h2 text-ink px-1">Testlar</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {tests.map((test) => (
              <TestCard
                key={test.index}
                test={test}
                isNext={nextTest?.index === test.index}
                onStart={() => startPractice({ kind: 'topic_test', category: topic.category, testIndex: test.index })}
              />
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}

function TestCard({ test, isNext, onStart }: { test: TopicTest; isNext: boolean; onStart: () => void }) {
  const best = test.bestCorrect;
  const done = best !== undefined && best !== null;
  const ratio = done ? best / test.questionCount : 0;
  const tone = scoreTone(ratio);
  return (
    <button
      type="button"
      onClick={onStart}
      className={`p-4 rounded-card bg-surface text-left flex flex-col gap-3 pressable focus-ring cursor-pointer hover:shadow-float ${
        isNext ? 'shadow-[inset_0_0_0_2px_#2563EB]' : 'shadow-card'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="type-title text-ink tnum">{test.index}-test</span>
        {done ? (
          <Badge tone={tone}>
            {best}/{test.questionCount}
          </Badge>
        ) : isNext ? (
          <Badge tone="brand">Navbatda</Badge>
        ) : null}
      </div>
      {done ? (
        <ProgressBar value={ratio * 100} tone={tone} size="sm" />
      ) : (
        <span className="type-caption text-muted tnum">{test.questionCount} savol</span>
      )}
    </button>
  );
}

// Topics, tickets or signs: three ways through the same question bank.
function StudySwitch({ view, onChange }: { view: StudyView; onChange: (v: StudyView) => void }) {
  return (
    <Segmented
      label="O'rganish usuli"
      value={view}
      onChange={onChange}
      className="self-stretch sm:self-start"
      options={[
        { id: 'topics', label: 'Mavzular' },
        { id: 'tickets', label: 'Biletlar' },
        { id: 'signs', label: 'Belgilar' },
      ]}
    />
  );
}
