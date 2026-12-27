'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Page } from '@/components/common/DeviceWrapper';
import { COVERAGE_STATES } from '@/components/learning/Coverage';
import { BookmarkButton } from '@/components/test/BookmarkButton';
import { Button } from '@/components/ui/Button';
import { ListGroup, PageHeader, Skeleton } from '@/components/ui/Surface';
import { categoryMeta } from '@/data/categories';
import { useT } from '@/i18n';
import type { SavedQuestion } from '@/types';

const SESSION_SIZE = 20;

// The questions the learner saved, latest first, to go through again. Null
// while the list is on its way.
export function SavedView({ saved: list, onBack }: { saved: SavedQuestion[] | null; onBack: () => void }) {
  const saved = list ?? [];
  const { setSaved, startPractice } = useApp();
  const { t, lang } = useT();
  // One taken off stays in its place until the learner leaves, so a slip of
  // the finger can be put right.
  const [removed, setRemoved] = useState<SavedQuestion[]>([]);
  const isSaved = (id: string) => saved.some((q) => q.id === id);
  const shown = [...saved, ...removed.filter((q) => !isSaved(q.id))].sort((a, b) => b.savedAt.localeCompare(a.savedAt));

  // In braces: newer browsers return a promise here, which is no clean-up.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const toggle = (q: SavedQuestion) => {
    const on = !isSaved(q.id);
    setRemoved((list) => (on ? list.filter((x) => x.id !== q.id) : [...list, q]));
    setSaved(q, on);
  };

  return (
    <Page width="max-w-3xl" className="!gap-5">
      <button
        type="button"
        onClick={onBack}
        className="self-start -ml-1 flex items-center gap-1.5 h-11 pl-2 pr-3 -my-1 rounded-full type-caption font-semibold text-body hover:bg-surface-2 pressable focus-ring cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('nav.home')}
      </button>
      <PageHeader title={t('saved.title')} subtitle={saved.length > SESSION_SIZE ? t('unit.qTa', { n: saved.length }) : undefined} />

      {saved.length > 0 && (
        <Button
          block
          className="sm:w-auto sm:self-start sm:px-7"
          icon={<Play className="w-[18px] h-[18px] shrink-0 fill-current" />}
          onClick={() => startPractice({ kind: 'saved' })}
        >
          {t('saved.start', { n: Math.min(SESSION_SIZE, saved.length) })}
        </Button>
      )}

      {!list ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="type-body text-muted">{t('saved.empty')}</p>
      ) : (
        <ListGroup>
          {shown.map((q) => {
            const state = COVERAGE_STATES.find((s) => s.id === q.state);
            const on = isSaved(q.id);
            return (
              <div key={q.id} className="flex items-center gap-1 pr-4">
                <button
                  type="button"
                  disabled={!on}
                  onClick={() => startPractice({ kind: 'saved', first: q.id })}
                  className="flex-1 min-w-0 min-h-14 pl-4 pr-2 py-3 text-left transition-colors enabled:hover:bg-surface-2/60 enabled:active:bg-surface-2 enabled:cursor-pointer disabled:opacity-50 focus-ring"
                >
                  <span className="type-title text-ink line-clamp-2">{q.prompt}</span>
                  <span className="type-caption text-muted mt-1 flex flex-wrap items-center gap-x-2">
                    <span>{categoryMeta(q.category, lang).title}</span>
                    {state && (
                      <span className="inline-flex items-center gap-1.5 text-body font-medium">
                        <span className="w-2 h-2 rounded-[3px]" style={{ backgroundColor: state.color }} aria-hidden />
                        {t(state.label)}
                      </span>
                    )}
                  </span>
                </button>
                <BookmarkButton saved={on} onToggle={() => toggle(q)} className="!my-0" />
              </div>
            );
          })}
        </ListGroup>
      )}
    </Page>
  );
}
