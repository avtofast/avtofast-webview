'use client';

import React from 'react';
import { Check, Play } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/Button';
import { Card, ProgressBar, Skeleton } from '@/components/ui/Surface';
import type { Ticket } from '@/types';
import { EXAM_PASS_RATIO, examPassRule } from '@/lib/exam';
import { useT } from '@/i18n';

// A ticket is "known" at the exam's own pass bar.
export const ticketPassed = (k: Ticket) => k.bestCorrect !== undefined && k.bestCorrect / k.questionCount >= EXAM_PASS_RATIO;

// The numbered exam tickets, as learners know them from Prepdrive and the
// exam centres. Each card shows the best score so far, coloured against the
// exam's pass bar, so the tickets still to master stand out.
export function TicketsView() {
  const { tickets, startPractice } = useApp();
  const { t } = useT();

  if (!tickets) {
    return (
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2.5">
        {Array.from({ length: 30 }).map((_, i) => (
          <Skeleton key={i} className="aspect-square !rounded-btn" />
        ))}
      </div>
    );
  }

  if (tickets.length === 0) {
    return <p className="type-body text-muted">{t('tickets.empty')}</p>;
  }

  const passed = tickets.filter(ticketPassed).length;
  const attempted = tickets.filter((k) => k.attempts > 0).length;
  // Where to carry on: the first ticket never tried, else the first not yet
  // passed.
  const next = tickets.find((k) => k.attempts === 0) ?? tickets.find((k) => !ticketPassed(k));

  return (
    <div className="flex flex-col gap-5">
      <Card float className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex-1 min-w-0">
          <div className="type-label text-muted">{t('tickets.mastered')}</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="text-[40px] leading-none font-bold tracking-[-0.04em] text-ink tnum">{passed}</span>
            <span className="type-h2 text-muted tnum">/ {tickets.length}</span>
          </div>
          <ProgressBar value={(passed / tickets.length) * 100} tone="success" className="mt-3 sm:max-w-sm" />
          <p className="type-caption text-muted mt-2 tnum">{t('tickets.attempted', { n: attempted, rule: examPassRule(t) })}</p>
        </div>
        {next && (
          <Button icon={<Play className="w-[18px] h-[18px] fill-current" />} onClick={() => startPractice({ kind: 'ticket', ticketNumber: next.number })}>
            {t('tickets.start', { n: next.number })}
          </Button>
        )}
      </Card>

      <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 type-caption text-muted">
        <Legend className="bg-success" label={t('tickets.legendMastered')} />
        <Legend className="bg-warning" label="60%+" />
        <Legend className="bg-danger" label={t('tickets.legendBelow')} />
        <Legend className="bg-surface-3" label={t('tickets.legendNone')} />
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2.5">
        {tickets.map((k) => (
          <TicketCell key={k.number} ticket={k} isNext={next?.number === k.number} onStart={() => startPractice({ kind: 'ticket', ticketNumber: k.number })} />
        ))}
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${className}`} />
      {label}
    </span>
  );
}

// On the canvas a ticket not tried yet is a small card; flat, on a card, it is
// a neutral fill.
export function TicketCell({ ticket, isNext, flat, onStart }: { ticket: Ticket; isNext?: boolean; flat?: boolean; onStart: () => void }) {
  const { t } = useT();
  const done = ticket.bestCorrect !== undefined;
  const ratio = done ? ticket.bestCorrect! / ticket.questionCount : 0;
  const mastered = ticketPassed(ticket);
  const style = !done
    ? flat
      ? 'bg-surface-2 text-ink'
      : 'bg-surface text-ink shadow-card'
    : mastered
      ? 'bg-success-tint text-success-text'
      : ratio >= 0.6
        ? 'bg-warning-tint text-warning-text'
        : 'bg-danger-tint text-danger-text';

  return (
    <button
      type="button"
      onClick={onStart}
      aria-label={`${t('tickets.cellAria', { n: ticket.number })}${done ? t('tickets.cellBest', { best: ticket.bestCorrect!, total: ticket.questionCount }) : ''}`}
      className={`relative aspect-square rounded-btn flex flex-col items-center justify-center pressable focus-ring cursor-pointer hover:brightness-[0.98] ${style} ${
        isNext ? '!shadow-[inset_0_0_0_2px_#2563EB]' : ''
      }`}
    >
      <span className="text-[20px] leading-none font-semibold tracking-[-0.4px] tnum">{ticket.number}</span>
      <span className="text-[11px] leading-none mt-1.5 font-medium opacity-80 tnum">
        {mastered ? (
          <Check className="w-3.5 h-3.5" strokeWidth={3} />
        ) : done ? (
          `${ticket.bestCorrect}/${ticket.questionCount}`
        ) : (
          t('tickets.cellQuestions', { n: ticket.questionCount })
        )}
      </span>
    </button>
  );
}
