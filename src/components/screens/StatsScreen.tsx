'use client';

import React, { useEffect, useState } from 'react';
import { Play, Target } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Page } from '@/components/common/DeviceWrapper';
import { answeredOf, COVERAGE_STATES, CoverageBar, CoverageRing } from '@/components/learning/Coverage';
import { TicketCell, ticketPassed } from '@/components/screens/TicketsView';
import { Button } from '@/components/ui/Button';
import { Badge, Card, ListGroup, Notice, PageHeader, Row, Segmented, Skeleton } from '@/components/ui/Surface';
import { categoryMeta } from '@/data/categories';
import { useT } from '@/i18n';
import type { CoverageCounts, ExamRecord, PracticeRequest, TopicCoverage, UnfinishedState } from '@/types';

type View = 'tickets' | 'topics' | 'exams';

const SESSION_SIZE = 20;
const EXAMS_SHOWN = 10;

// What to work on next: questions never met, then the wrong ones, then those
// right only once. Null when everything is known.
const nextState = (c: CoverageCounts): UnfinishedState | null => (['new', 'wrong', 'once'] as const).find((s) => c[s] > 0) ?? null;

// How much of the question bank is done and how well, with the tickets, the
// topics and the mock exams behind it.
export function StatsScreen() {
  const { coverage, exams, statsFailed, loadStats, practiceRequest, diagnosticOpen } = useApp();
  const { t } = useT();
  const [view, setView] = useState<View>('tickets');

  // Asked for again whenever a test closes, so its answers show here.
  const covered = Boolean(practiceRequest) || diagnosticOpen;
  useEffect(() => {
    if (!covered) loadStats();
  }, [covered, loadStats]);

  return (
    <Page width="max-w-3xl" className="!gap-5">
      <PageHeader title={t('stats.title')} />

      {statsFailed && (
        <Notice action={t('common.retry')} onAction={loadStats}>
          {t('stats.loadError')}
        </Notice>
      )}

      {coverage ? <CoverageCard counts={coverage} /> : !statsFailed && <Skeleton className="h-72" />}

      <Segmented
        label={t('stats.viewsAria')}
        value={view}
        onChange={setView}
        className="self-stretch"
        options={[
          { id: 'tickets', label: t('study.tickets') },
          { id: 'topics', label: t('study.topics') },
          { id: 'exams', label: t('stats.exams') },
        ]}
      />

      {view === 'tickets' && <TicketStats />}
      {view === 'topics' && (coverage ? <TopicStats topics={coverage.topics} /> : !statsFailed && <Skeleton className="h-64" />)}
      {view === 'exams' && (exams ? <ExamStats exams={exams} /> : !statsFailed && <Skeleton className="h-64" />)}
    </Page>
  );
}

function CoverageCard({ counts }: { counts: CoverageCounts }) {
  const { startPractice } = useApp();
  const { t } = useT();
  const next = nextState(counts);
  const size = (state: UnfinishedState) => Math.min(SESSION_SIZE, counts[state]);

  return (
    <Card float className="flex flex-col gap-5">
      <div className="flex items-center gap-3 min-[360px]:gap-4 sm:gap-8">
        <CoverageRing counts={counts} caption={t('stats.answered')} />
        <ul className="flex-1 min-w-0 flex flex-col gap-2 sm:gap-2.5">
          {COVERAGE_STATES.map((s) => (
            <li key={s.id} className="flex items-center gap-2 type-caption sm:text-[15px] text-body">
              <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: s.color }} aria-hidden />
              <span className="flex-1 min-w-0">{t(s.label)}</span>
              <span className="text-[15px] font-semibold text-ink tnum">{counts[s.id]}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="type-caption text-muted">
        {t('stats.of', { answered: answeredOf(counts), total: counts.total })} {t('stats.strongMeans')}
      </p>
      <div className="flex flex-col sm:flex-row gap-2.5">
        {next ? (
          <Button block icon={<Play className="w-[18px] h-[18px] shrink-0 fill-current" />} onClick={() => startPractice({ kind: 'state', state: next })}>
            {t(`stats.start.${next}`, { n: size(next) })}
          </Button>
        ) : (
          <Button block icon={<Play className="w-[18px] h-[18px] shrink-0 fill-current" />} onClick={() => startPractice({ kind: 'random' })}>
            {t('stats.start.all')}
          </Button>
        )}
        {next === 'new' && counts.wrong > 0 && (
          <Button block variant="secondary" icon={<Target className="w-[18px] h-[18px] shrink-0" />} onClick={() => startPractice({ kind: 'state', state: 'wrong' })}>
            {t('stats.start.wrong', { n: size('wrong') })}
          </Button>
        )}
      </div>
    </Card>
  );
}

function TicketStats() {
  const { tickets, startPractice } = useApp();
  const { t } = useT();
  if (!tickets) return <Skeleton className="h-64" />;
  if (tickets.length === 0) return <p className="type-body text-muted">{t('tickets.empty')}</p>;
  return (
    <Card className="flex flex-col gap-4">
      <p className="type-body text-body tnum">{t('stats.ticketsPassed', { n: tickets.filter(ticketPassed).length, total: tickets.length })}</p>
      <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
        {tickets.map((k) => (
          <TicketCell key={k.number} ticket={k} flat onStart={() => startPractice({ kind: 'ticket', ticketNumber: k.number })} />
        ))}
      </div>
    </Card>
  );
}

function TopicStats({ topics }: { topics: TopicCoverage[] }) {
  const { startPractice } = useApp();
  const { t, lang } = useT();
  const request = (c: TopicCoverage): PracticeRequest => {
    const state = nextState(c);
    return state ? { kind: 'state', state, category: c.category } : { kind: 'random', category: c.category };
  };
  return (
    <div className="flex flex-col gap-2.5">
      <p className="type-caption text-muted px-1">{t('stats.topicsHint')}</p>
      <ListGroup>
        {topics.map((c) => (
          <Row
            key={c.category}
            title={categoryMeta(c.category, lang).title}
            subtitle={
              <span className="flex items-center gap-3 mt-1.5">
                <CoverageBar counts={c} />
                <span className="shrink-0 min-w-14 text-right tnum">
                  {answeredOf(c)}/{c.total}
                </span>
              </span>
            }
            chevron
            onClick={() => startPractice(request(c))}
          />
        ))}
      </ListGroup>
    </div>
  );
}

function ExamStats({ exams }: { exams: ExamRecord[] }) {
  const { setActiveTab } = useApp();
  const { t } = useT();
  const [all, setAll] = useState(false);
  const months = t('date.months').split(' ');
  const day = (iso: string) => {
    const d = new Date(iso);
    return t('date.day', { d: d.getDate(), month: months[d.getMonth()] });
  };

  if (exams.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-4">
        <p className="type-body text-body">{t('stats.noExams')}</p>
        <Button size="md" variant="secondary" onClick={() => setActiveTab('exam')}>
          {t('stats.toExam')}
        </Button>
      </Card>
    );
  }
  const best = exams.reduce((a, b) => (b.correctCount / b.questionCount > a.correctCount / a.questionCount ? b : a));
  return (
    <div className="flex flex-col gap-2.5">
      <p className="type-caption text-muted px-1 tnum">
        {t('stats.examsPassed', {
          total: exams.length,
          n: exams.filter((e) => e.passed).length,
          best: `${best.correctCount}/${best.questionCount}`,
        })}
      </p>
      <ListGroup>
        {(all ? exams : exams.slice(0, EXAMS_SHOWN)).map((e) => (
          <Row
            key={e.id}
            leading={
              <span className="w-14 text-[17px] font-semibold text-ink tnum">
                {e.correctCount}/{e.questionCount}
              </span>
            }
            title={day(e.startedAt)}
            subtitle={t('unit.min', { n: e.minutes })}
            trailing={<Badge tone={e.passed ? 'success' : 'danger'}>{t(e.passed ? 'stats.passed' : 'stats.failed')}</Badge>}
          />
        ))}
      </ListGroup>
      {!all && exams.length > EXAMS_SHOWN && (
        <Button size="md" variant="ghost" className="self-center" onClick={() => setAll(true)}>
          {t('stats.showAll', { n: exams.length })}
        </Button>
      )}
    </div>
  );
}
