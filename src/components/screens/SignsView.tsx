'use client';

import React, { useMemo, useState } from 'react';
import { BookOpenText, Brain, ChevronLeft, ChevronRight, ListChecks } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { resolveMediaUrl } from '@/services/api';
import { useRoadSigns } from '@/hooks/useRoadSigns';
import { useSignDrillStats } from '@/hooks/useSignDrillStats';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button, IconButton } from '@/components/ui/Button';
import { Card, Notice, ProgressBar, SearchField, Skeleton } from '@/components/ui/Surface';
import type { RoadSign } from '@/types';
import { useT } from '@/i18n';

interface Located {
  sign: RoadSign;
  groupTitle: string;
}

// The road sign reference: every sign of the Rules' appendix 1 with its
// picture, and on tap its official wording and the bank questions that cite
// it — so a learner who misread a sign can go straight to the rule and then
// to every question that tests it.
export function SignsView() {
  const { startPractice, startSignDrill } = useApp();
  const { groups, error, retry } = useRoadSigns();
  const stats = useSignDrillStats();
  const { t } = useT();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string>('all');
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const visible: Located[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (groups ?? [])
      .filter((g) => group === 'all' || g.key === group)
      .flatMap((g) => g.signs.map((sign) => ({ sign, groupTitle: g.title })))
      .filter(({ sign }) => !q || sign.code.startsWith(q) || sign.title.toLowerCase().includes(q));
  }, [groups, group, query]);

  // Consecutive signs of one group form a section; index is the sign's place
  // in the whole visible list, which the detail sheet walks through.
  const sections = useMemo(() => {
    const out: { title: string; items: { sign: RoadSign; index: number }[] }[] = [];
    visible.forEach(({ sign, groupTitle }, index) => {
      if (out.length === 0 || out[out.length - 1].title !== groupTitle) out.push({ title: groupTitle, items: [] });
      out[out.length - 1].items.push({ sign, index });
    });
    return out;
  }, [visible]);

  if (error) {
    return (
      <Notice action={t('common.retry')} onAction={retry}>
        {t('signs.loadError')}
      </Notice>
    );
  }
  if (!groups) {
    return (
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
        {Array.from({ length: 12 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[3/4]" />
        ))}
      </div>
    );
  }

  const total = groups.reduce((n, g) => n + g.signs.length, 0);
  const open = openIndex !== null ? visible[openIndex] : null;

  return (
    <div className="flex flex-col gap-5">
      {/* The way to learn them, not just look them up. */}
      <Card float className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <span className="w-11 h-11 rounded-xl bg-brand text-white flex items-center justify-center shrink-0">
            <Brain className="w-[22px] h-[22px]" />
          </span>
          <div className="flex-1 min-w-0">
            <h3 className="type-title text-ink">{t('signs.drill')}</h3>
            <p className="type-caption text-muted mt-0.5">
              {stats
                ? stats.due > 0
                  ? t('signs.due', { n: stats.due })
                  : stats.learned > 0
                    ? t('signs.learned', { learned: stats.learned, total: stats.total })
                    : t('signs.drillHint')
                : t('common.loading')}
            </p>
            {stats && stats.learned > 0 && <ProgressBar value={(stats.learned / stats.total) * 100} tone="success" size="sm" className="mt-2 max-w-xs" />}
          </div>
        </div>
        <Button onClick={() => startSignDrill(group === 'all' ? undefined : group)}>
          {stats?.due ? t('signs.review') : t('signs.begin')}
          {group !== 'all' ? t('signs.thisGroup') : ''}
        </Button>
      </Card>

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchField
          value={query}
          onChange={(v) => {
            setQuery(v);
            setOpenIndex(null);
          }}
          placeholder={t('signs.search')}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        <Chip active={group === 'all'} onClick={() => setGroup('all')} label={t('common.all')} count={total} />
        {groups.map((g) => (
          <Chip key={g.key} active={group === g.key} onClick={() => setGroup(g.key)} label={g.title} count={g.signs.length} />
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="type-body text-muted py-6 text-center">{t('signs.notFound')}</p>
      ) : (
        <div className="flex flex-col gap-6">
          {sections.map((section) => (
            <section key={section.title} aria-label={section.title} className="flex flex-col gap-3">
              {/* Stays under the app header while its signs scroll past, so a
                  long "Barchasi" list always says which group is on screen. */}
              <h3 className="sticky top-14 sm:top-16 z-10 -mx-4 px-5 sm:mx-0 sm:px-1 py-2 frost flex items-baseline justify-between gap-2">
                <span className="type-h2 text-ink">{section.title}</span>
                <span className="type-caption text-muted tnum">{t('unit.signs', { n: section.items.length })}</span>
              </h3>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                {section.items.map(({ sign, index: i }) => (
                  <button
                    key={`${sign.code}-${sign.imageUrl}`}
                    type="button"
                    onClick={() => setOpenIndex(i)}
                    className="relative p-2.5 rounded-card bg-surface shadow-card flex flex-col items-center gap-1.5 text-center pressable focus-ring cursor-pointer hover:shadow-float"
                  >
                    <div className="w-full aspect-square rounded-xl bg-white flex items-center justify-center p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={resolveMediaUrl(sign.imageUrl)} alt={sign.title} loading="lazy" className="max-w-full max-h-full object-contain" />
                    </div>
                    <span className="text-[12px] font-semibold text-brand-text tnum">{sign.code || '—'}</span>
                    <span className="text-[11px] leading-[1.3] font-medium text-body line-clamp-2">{sign.title}</span>
                    {sign.questionCount > 0 && (
                      <span
                        className="absolute top-1.5 right-1.5 min-w-5 h-5 px-1 rounded-full bg-ink text-canvas text-[10px] font-semibold tnum flex items-center justify-center"
                        title={t('unit.qTa', { n: sign.questionCount })}
                      >
                        {sign.questionCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {open && (
        <SignSheet
          located={open}
          position={`${openIndex! + 1} / ${visible.length}`}
          onClose={() => setOpenIndex(null)}
          onPrev={openIndex! > 0 ? () => setOpenIndex(openIndex! - 1) : undefined}
          onNext={openIndex! < visible.length - 1 ? () => setOpenIndex(openIndex! + 1) : undefined}
          onPractice={() => {
            setOpenIndex(null);
            startPractice({ kind: 'sign', code: open.sign.code, title: open.sign.title });
          }}
        />
      )}
    </div>
  );
}

function Chip({ active, label, count, onClick }: { active: boolean; label: string; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer pressable focus-ring ${
        active ? 'bg-ink text-canvas' : 'bg-surface text-body shadow-card hover:text-ink'
      }`}
    >
      {label}
      <span className={`tnum ${active ? 'opacity-70' : 'text-faint'}`}>{count}</span>
    </button>
  );
}

interface SignSheetProps {
  located: Located;
  position: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onPractice: () => void;
}

// One sign, studied: picture, number and name, the Rules' own words, and the
// questions behind it. A sheet from the bottom on phones and in Telegram, a
// dialog on wide screens; arrows (and ← →) walk through the signs in view.
function SignSheet({ located, position, onClose, onPrev, onNext, onPractice }: SignSheetProps) {
  const { sign, groupTitle } = located;
  const { t } = useT();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') onPrev?.();
      else if (e.key === 'ArrowRight') onNext?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPrev, onNext]);

  return (
    <BottomSheet
      isOpen
      onClose={onClose}
      label={sign.title}
      title={<span className="type-caption text-muted tnum">{position}</span>}
      headerExtra={
        <div className="flex items-center gap-1">
          <IconButton label={t('signs.prev')} onClick={onPrev} disabled={!onPrev}>
            <ChevronLeft className="w-5 h-5" />
          </IconButton>
          <IconButton label={t('signs.next')} onClick={onNext} disabled={!onNext}>
            <ChevronRight className="w-5 h-5" />
          </IconButton>
        </div>
      }
      footer={
        sign.questionCount > 0 ? (
          <Button block icon={<ListChecks className="w-[18px] h-[18px]" />} onClick={onPractice}>
            {t('signs.practice', { n: sign.questionCount })}
          </Button>
        ) : (
          <p className="h-[52px] flex items-center justify-center type-caption text-muted text-center">{t('signs.noQuestions')}</p>
        )
      }
    >
      <div key={sign.code + sign.title} className="flex flex-col gap-4 animate-rise-in">
        <div className="flex items-center gap-4">
          <div className="w-28 h-28 shrink-0 rounded-card bg-white shadow-card flex items-center justify-center p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={resolveMediaUrl(sign.imageUrl)} alt={sign.title} className="max-w-full max-h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="type-label text-muted">{groupTitle}</div>
            <div className="type-h1 text-brand-text tnum mt-1">{sign.code}</div>
            <h3 className="type-h2 text-ink">{sign.title}</h3>
          </div>
        </div>

        {sign.description.length > 0 ? (
          <div className="p-4 rounded-card bg-surface shadow-card">
            <div className="flex items-center gap-1.5 type-label text-brand-text mb-2.5">
              <BookOpenText className="w-3.5 h-3.5" />
              {t('common.signOfficial')}
            </div>
            <div className="flex flex-col gap-2">
              {sign.description.map((p, i) => (
                <p key={i} className="type-body text-body selectable">
                  {p}
                </p>
              ))}
            </div>
          </div>
        ) : (
          <p className="type-body text-muted">{t('signs.noDescription')}</p>
        )}
      </div>
    </BottomSheet>
  );
}
