'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, BookOpenText, Check, Copy, Play, Shuffle, Target, TriangleAlert } from 'lucide-react';
import { useApp, StudyView } from '@/context/AppContext';
import { TicketsView } from '@/components/screens/TicketsView';
import { SavedView } from '@/components/screens/SavedView';
import { SignsView } from '@/components/screens/SignsView';
import { api } from '@/services/api';
import { categoryMeta, groupTitle, topicSource, topicTitle, TOPIC_GROUPS } from '@/data/categories';
import { useT } from '@/i18n';
import { Page } from '@/components/common/DeviceWrapper';
import { Button } from '@/components/ui/Button';
import { Badge, Card, IconTile, ListGroup, Notice, PageHeader, ProgressBar, Row, SearchField, Segmented, Skeleton } from '@/components/ui/Surface';
import { ProgressRing } from '@/components/ui/ProgressRing';
import type { TopicSummary, TopicTest } from '@/types';
import { scoreTone } from '@/lib/exam';

export function TopicsScreen() {
  const { topics, tickets, loadError, refresh, practiceRequest, studyView, openStudy, learning, saved, startPractice, startTwins } = useApp();
  const { t, lang } = useT();
  const [query, setQuery] = useState('');
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);

  if (savedOpen && saved) return <SavedView saved={saved} onBack={() => setSavedOpen(false)} />;

  const open = topics?.find((t) => t.category === openCategory);
  if (open) {
    return <TopicDetail topic={open} onBack={() => setOpenCategory(null)} reloadKey={practiceRequest} />;
  }

  if (studyView === 'signs') {
    return (
      <Page>
        <StudySwitch view={studyView} onChange={openStudy} />
        <PageHeader title={t('signs.title')} subtitle={t('signs.subtitle')} />
        <SignsView />
      </Page>
    );
  }

  if (studyView === 'tickets') {
    return (
      <Page>
        <StudySwitch view={studyView} onChange={openStudy} />
        <PageHeader
          title={t('tickets.title')}
          subtitle={tickets ? t('tickets.subtitle', { n: tickets.length }) : t('tickets.loading')}
        />
        <TicketsView />
      </Page>
    );
  }

  const q = query.trim().toLowerCase();
  const visible = (topics ?? []).filter((topic) => {
    if (!q) return true;
    return [
      topicTitle(topic.category, topic.title, lang),
      groupTitle(topic.group, topic.groupTitle, lang),
      topicSource(topic.category, topic.source, lang),
    ].some((s) => s?.toLowerCase().includes(q));
  });
  // Topics arrive in syllabus order; grouping keeps that order within each
  // heading, and headings follow the order of their first topic.
  const groups: { key: string; title: string; topics: TopicSummary[] }[] = [];
  for (const topic of visible) {
    let g = groups.find((x) => x.key === topic.group);
    if (!g) {
      g = { key: topic.group, title: groupTitle(topic.group, topic.groupTitle, lang), topics: [] };
      groups.push(g);
    }
    g.topics.push(topic);
  }
  const totalQuestions = (topics ?? []).reduce((sum, t) => sum + t.questionCount, 0);
  const topicCount = (topics ?? []).length;

  return (
    <Page>
      <StudySwitch view={studyView} onChange={openStudy} />
      <PageHeader
        title={t('study.topics')}
        subtitle={
          topics
            ? t('topics.subtitle', { questions: t('unit.qTa', { n: totalQuestions }), topics: t('topics.countAcc', { n: topicCount }) })
            : t('topics.loading')
        }
      >
        <SearchField value={query} onChange={setQuery} placeholder={t('topics.search')} />
      </PageHeader>

      {loadError && !topics && (
        <Notice action={t('common.retry')} onAction={refresh}>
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

      {/* Each hidden while there is nothing in it: the trap questions until
          the server has enough answers to know the hard ones. */}
      {!q && (!!saved?.length || !!learning?.twinPairCount || !!learning?.trapQuestionCount) && (
        <ListGroup>
          {!!saved?.length && (
            <Row
              leading={<IconTile icon={Bookmark} color="#2563EB" />}
              title={t('saved.title')}
              subtitle={t('unit.qTa', { n: saved.length })}
              chevron
              onClick={() => setSavedOpen(true)}
            />
          )}
          {!!learning?.twinPairCount && (
            <Row
              leading={<IconTile icon={Copy} color="#7C3AED" />}
              title={t('twins.title')}
              subtitle={t('twins.subtitle')}
              chevron
              onClick={startTwins}
            />
          )}
          {!!learning?.trapQuestionCount && (
            <Row
              leading={<IconTile icon={TriangleAlert} color="#D97706" />}
              title={t('traps.title')}
              subtitle={t('traps.subtitle')}
              chevron
              onClick={() => startPractice({ kind: 'traps' })}
            />
          )}
        </ListGroup>
      )}

      {topics && groups.length === 0 && <p className="type-body text-muted text-center py-6">{t('topics.notFound', { q: query })}</p>}

      {groups.map((group) => {
        const meta = TOPIC_GROUPS[group.key];
        const Icon = meta?.icon ?? BookOpenText;
        const color = meta?.color ?? '#64748B';
        const questions = group.topics.reduce((s, x) => s + x.questionCount, 0);
        const tests = group.topics.reduce((s, x) => s + x.testCount, 0);
        const done = group.topics.reduce((s, x) => s + x.completedTests, 0);
        return (
          <section key={group.key} className="flex flex-col gap-3">
            <div className="flex items-center gap-3 px-1">
              <IconTile icon={Icon} color={color} size={36} />
              <div className="flex-1 min-w-0">
                <h2 className="type-h2 text-ink">{group.title}</h2>
                <p className="type-caption text-muted tnum">
                  {t('unit.topics', { n: group.topics.length })} · {t('unit.q', { n: questions })}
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
  const { t, lang } = useT();
  const coverage = topic.testCount > 0 ? Math.round((topic.completedTests / topic.testCount) * 100) : 0;
  const empty = topic.questionCount === 0;
  const source = topicSource(topic.category, topic.source, lang);
  const complete = !empty && topic.completedTests >= topic.testCount;

  return (
    <Row
      onClick={onOpen}
      disabled={empty}
      title={topicTitle(topic.category, topic.title, lang)}
      subtitle={
        <span className="flex flex-wrap gap-x-2 tnum">
          {source && <span>{source}</span>}
          <span>
            {empty
              ? t('topics.comingSoon')
              : `${t('unit.q', { n: topic.questionCount })} · ${t('unit.testsFraction', { done: topic.completedTests, total: topic.testCount })}`}
          </span>
        </span>
      }
      trailing={
        <>
          {topic.dueMistakes > 0 && <Badge tone="danger">{t('unit.mistakesShort', { n: topic.dueMistakes })}</Badge>}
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
  const { t, lang } = useT();
  const [tests, setTests] = useState<TopicTest[] | null>(null);
  const [error, setError] = useState(false);
  const meta = categoryMeta(topic.category, lang);
  const source = topicSource(topic.category, topic.source, lang);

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
        {t('study.topics')}
      </button>

      <Card float className="flex flex-col gap-5 !p-5 sm:!p-6">
        <div className="flex items-start gap-4">
          <IconTile icon={meta.icon} color={meta.color} size={52} />
          <div className="flex-1 min-w-0">
            <div className="type-label text-muted">{groupTitle(topic.group, topic.groupTitle, lang)}</div>
            <h1 className="type-h1 text-ink mt-1">{topicTitle(topic.category, topic.title, lang)}</h1>
            {source && <p className="type-caption text-muted mt-1">{source}</p>}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 type-caption text-muted mb-2 tnum">
            <span>
              {t('topics.testsDone', { done: topic.completedTests, total: topic.testCount })} · {t('unit.q', { n: topic.questionCount })}
            </span>
            {topic.accuracyPercent > 0 && <span className="font-semibold text-body shrink-0">{t('topics.accuracy', { n: topic.accuracyPercent })}</span>}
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
            {t('topics.startTest', { n: nextTest.index })}
          </Button>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" className="!px-3" icon={<Shuffle className="w-[18px] h-[18px] shrink-0" />} onClick={() => startPractice({ kind: 'random', category: topic.category })}>
          {t('topics.random20')}
        </Button>
        <Button
          variant={topic.dueMistakes > 0 ? 'danger-soft' : 'secondary'}
          disabled={topic.dueMistakes === 0}
          className="!px-3"
          icon={<Target className="w-[18px] h-[18px] shrink-0" />}
          onClick={() => startPractice({ kind: 'mistakes', category: topic.category })}
        >
          {t('topics.mistakes', { n: topic.dueMistakes })}
        </Button>
      </div>

      {error && <Notice>{t('topics.testsError')}</Notice>}

      {!tests && !error && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {tests && (
        <section className="flex flex-col gap-3">
          <h2 className="type-h2 text-ink px-1">{t('topics.tests')}</h2>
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
  const { t } = useT();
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
      <div className="flex items-center justify-between gap-2">
        <span className="type-title text-ink tnum whitespace-nowrap">{t('unit.test', { n: test.index })}</span>
        {done ? (
          <Badge tone={tone}>
            {best}/{test.questionCount}
          </Badge>
        ) : isNext ? (
          <Badge tone="brand">{t('topics.next')}</Badge>
        ) : null}
      </div>
      {done ? (
        <ProgressBar value={ratio * 100} tone={tone} size="sm" />
      ) : (
        <span className="type-caption text-muted tnum">{t('unit.q', { n: test.questionCount })}</span>
      )}
    </button>
  );
}

// Topics, tickets or signs: three ways through the same question bank.
function StudySwitch({ view, onChange }: { view: StudyView; onChange: (v: StudyView) => void }) {
  const { t } = useT();
  return (
    <Segmented
      label={t('study.switchAria')}
      value={view}
      onChange={onChange}
      className="self-stretch sm:self-start"
      options={[
        { id: 'topics', label: t('study.topics') },
        { id: 'tickets', label: t('study.tickets') },
        { id: 'signs', label: t('study.signs') },
      ]}
    />
  );
}
