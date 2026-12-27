'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Play } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { useNumbers } from '@/hooks/useNumbers';
import { Page } from '@/components/common/DeviceWrapper';
import { Button } from '@/components/ui/Button';
import { Card, Chip, Notice, PageHeader, Skeleton } from '@/components/ui/Surface';
import { useT } from '@/i18n';
import type { NumberCard, NumberSection } from '@/types';

const SESSION_SIZE = 20;

// "Raqamlar": the numbers of the Rules on a scale, each with every case it
// belongs to, so that like numbers are learned side by side. With the numbers
// hidden the learner recalls them first and taps to check.
export function NumbersView({ onBack }: { onBack: () => void }) {
  const { startPractice, unfinished } = useApp();
  const { haptic } = useTelegram();
  const { t } = useT();
  const { groups, error, retry } = useNumbers();
  const [groupId, setGroupId] = useState<string>();
  const [hidden, setHidden] = useState(false);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const group = groups?.find((g) => g.id === groupId) ?? groups?.[0];

  // In braces: newer browsers return a promise here, which is no clean-up.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const select = (id: string) => {
    haptic('selection');
    setGroupId(id);
    setShown(new Set());
    window.scrollTo({ top: 0 });
  };
  const toggleHidden = () => {
    haptic('light');
    setHidden(!hidden);
    setShown(new Set());
  };
  const toggleOne = (key: string) => {
    haptic('light');
    setShown((was) => {
      const next = new Set(was);
      if (!next.delete(key)) next.add(key);
      return next;
    });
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

      <div className="flex items-center justify-between gap-3">
        <PageHeader title={t('numbers.title')} subtitle={hidden ? t('numbers.hiddenHint') : t('numbers.subtitle')} />
        <button
          type="button"
          onClick={toggleHidden}
          aria-pressed={hidden}
          aria-label={t('numbers.hide')}
          title={t('numbers.hide')}
          className={`shrink-0 w-12 h-12 rounded-full inline-flex items-center justify-center pressable focus-ring cursor-pointer ${hidden ? 'bg-brand-tint text-brand-text' : 'bg-surface-2 hover:bg-surface-3 text-ink'}`}
        >
          {hidden ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>

      {error ? (
        <Notice action={t('common.retry')} onAction={retry}>
          {t('numbers.loadError')}
        </Notice>
      ) : !groups || !group ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 -my-1.5 py-1.5 sm:mx-0 sm:px-0 sm:flex-wrap">
            {groups.map((g) => (
              <Chip key={g.id} active={g.id === group.id} onClick={() => select(g.id)} label={g.title} />
            ))}
          </div>

          <div className="flex flex-col gap-6">
            {group.sections.map((section, i) => (
              <Scale key={`${group.id}-${i}`} section={section} isHidden={(n) => hidden && !shown.has(`${i}-${n}`)} onToggle={hidden ? (n) => toggleOne(`${i}-${n}`) : undefined} />
            ))}
          </div>

          {/* Always at hand, unless a test left halfway has its bar there. */}
          {group.questionCount > 0 && (
            <div className={unfinished?.test ? undefined : 'sticky z-20 above-nav'}>
              <Button
                block
                className="shadow-float"
                icon={<Play className="w-[18px] h-[18px] shrink-0 fill-current" />}
                onClick={() => startPractice({ kind: 'numbers', group: group.id, title: group.title })}
              >
                {t('numbers.start', { group: group.title, n: Math.min(SESSION_SIZE, group.questionCount) })}
              </Button>
            </div>
          )}
        </>
      )}
    </Page>
  );
}

// The numbers of one kind on a line, smallest first.
function Scale({ section, isHidden, onToggle }: { section: NumberSection; isHidden: (index: number) => boolean; onToggle?: (index: number) => void }) {
  // The signs have no room for a unit; it stands over them.
  const unit = section.numbers.every((n) => n.limit) ? section.numbers[0].unit : undefined;
  return (
    <section>
      <h2 className="flex items-baseline justify-between gap-3 px-1 mb-2.5">
        <span className="type-title text-ink">{section.title}</span>
        {unit && <span className="type-caption text-muted shrink-0">{unit}</span>}
      </h2>
      <ol className="relative flex flex-col gap-2">
        <span className="absolute left-[35px] top-6 bottom-6 w-1 rounded-full bg-surface-3" aria-hidden />
        {section.numbers.map((number, i) => (
          <li key={i} className="relative flex items-center gap-3">
            <NumberMark number={number} hidden={isHidden(i)} onClick={onToggle && (() => onToggle(i))} />
            <Card className="flex-1 min-w-0 !px-4 !py-3 flex flex-col gap-1.5">
              {number.facts.map((fact) => (
                <span key={fact} className="type-body text-ink [overflow-wrap:anywhere]">
                  {fact}
                </span>
              ))}
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}

function NumberMark({ number, hidden, onClick }: { number: NumberCard; hidden: boolean; onClick?: () => void }) {
  const { t } = useT();
  const long = number.value.length > 5;
  const look = number.limit
    ? `w-[58px] h-[58px] mx-2 rounded-full bg-white border-[6px] border-danger text-[20px] ${hidden ? 'text-brand' : 'text-slate-900'}`
    : `w-[74px] min-h-[54px] px-1 rounded-2xl ${long ? 'text-[16px]' : 'text-[20px]'} ${hidden ? 'bg-brand-tint text-brand-text ring-2 ring-inset ring-brand' : 'bg-ink text-canvas'}`;
  const base = `shrink-0 flex flex-col items-center justify-center font-bold leading-tight tracking-[-0.5px] tnum ${look}`;
  const body = hidden ? (
    '?'
  ) : (
    <>
      <span className="whitespace-nowrap">{number.value}</span>
      {!number.limit && <span className="text-[12px] leading-[15px] font-medium tracking-normal opacity-75">{number.unit}</span>}
    </>
  );
  if (!onClick) return <span className={base}>{body}</span>;
  return (
    <button type="button" onClick={onClick} aria-label={hidden ? t('numbers.reveal') : `${number.value} ${number.unit}`} className={`${base} pressable focus-ring cursor-pointer`}>
      {body}
    </button>
  );
}
