'use client';

import React from 'react';
import { groupTitle, TOPIC_GROUPS } from '@/data/categories';
import { useT, type MessageKey, type TFunction } from '@/i18n';
import { Badge, IconTile, ListGroup, ProgressBar, Row, type Tone } from '@/components/ui/Surface';
import type { GroupMastery, MasteryLevel } from '@/types';

export const LEVEL_LABEL: Record<MasteryLevel, { label: MessageKey; tone: Tone; bar: 'success' | 'warning' | 'danger' | 'brand' }> = {
  strong: { label: 'mastery.strong', tone: 'success', bar: 'success' },
  fair: { label: 'mastery.fair', tone: 'warning', bar: 'warning' },
  weak: { label: 'mastery.weak', tone: 'danger', bar: 'danger' },
  unknown: { label: 'mastery.unknown', tone: 'neutral', bar: 'brand' },
};

// The eight topic groups as rows: how well each is known, and how much of
// the exam it is. Weakest first when sorted, so the eye lands on the work.
export function MasteryMap({
  groups,
  sort = false,
  onSelect,
}: {
  groups: GroupMastery[];
  sort?: boolean;
  onSelect?: (group: GroupMastery) => void;
}) {
  const { t, lang } = useT();
  const rows = sort
    ? [...groups].sort((a, b) => (a.level === 'unknown' ? 1 : 0) - (b.level === 'unknown' ? 1 : 0) || a.mastery - b.mastery)
    : groups;
  return (
    <ListGroup>
      {rows.map((g) => {
        const meta = TOPIC_GROUPS[g.key];
        const level = LEVEL_LABEL[g.level];
        const pct = Math.round(g.mastery * 100);
        return (
          <Row
            key={g.key}
            leading={meta ? <IconTile icon={meta.icon} color={meta.color} size={36} /> : undefined}
            title={<span className="block truncate">{groupTitle(g.key, g.title, lang)}</span>}
            subtitle={
              <span className="flex items-center gap-2.5">
                <ProgressBar value={g.level === 'unknown' ? 0 : pct} tone={level.bar} size="sm" className="max-w-36" />
                <span className="shrink-0 tnum">
                  {g.answered > 0 ? `${g.correct}/${g.answered}` : t('mastery.notYet')}
                  {g.weight > 0 ? t('mastery.examShare', { n: Math.round(g.weight * 20) }) : ''}
                </span>
              </span>
            }
            trailing={<Badge tone={level.tone}>{t(level.label)}</Badge>}
            chevron={Boolean(onSelect)}
            onClick={onSelect ? () => onSelect(g) : undefined}
          />
        );
      })}
    </ListGroup>
  );
}

// From this chance of passing on, the app calls the learner ready.
export const READY_AT = 0.8;

// "62%" with a word for it.
export function passVerdict(p: number, t: TFunction): { tone: Tone; label: string; text: string } {
  if (p >= READY_AT) return { tone: 'success', label: t('level.ready'), text: t('verdict.ready') };
  if (p >= 0.5) return { tone: 'brand', label: t('level.close'), text: t('verdict.close') };
  if (p >= 0.15) return { tone: 'warning', label: t('level.fair'), text: t('verdict.fair') };
  return { tone: 'danger', label: t('level.beginner'), text: t('verdict.beginner') };
}
