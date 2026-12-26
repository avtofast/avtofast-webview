import React from 'react';
import type { MessageKey } from '@/i18n';
import type { CoverageCounts, QuestionState } from '@/types';

// The four states a question can be in, best first, as every coverage picture
// draws them. Two greens: right once may have been a guess.
export const COVERAGE_STATES: { id: QuestionState; label: MessageKey; color: string }[] = [
  { id: 'strong', label: 'stats.strong', color: 'var(--color-success)' },
  { id: 'once', label: 'stats.once', color: 'var(--success-line)' },
  { id: 'wrong', label: 'stats.wrong', color: 'var(--color-danger)' },
  { id: 'new', label: 'stats.new', color: 'var(--line-strong)' },
];

export const answeredOf = (c: CoverageCounts) => c.total - c.new;

// Never 0% once there is an answer, nor 100% while a question is left.
export function coveragePercent(c: CoverageCounts): number {
  const answered = answeredOf(c);
  if (answered === 0) return 0;
  return Math.max(1, Math.floor((answered / c.total) * 100));
}

const RADIUS = 52;
const STROKE = 13;
const LENGTH = 2 * Math.PI * RADIUS;
const GAP = 2;
// Three questions of 1,229 must still be seen.
const MIN_ARC = 4;

// The whole bank as one ring.
export function CoverageRing({ counts, caption }: { counts: CoverageCounts; caption: string }) {
  const parts = COVERAGE_STATES.filter((s) => counts[s.id] > 0);
  const gap = parts.length > 1 ? GAP : 0;
  const lengths = parts.map((s) => Math.max(MIN_ARC, (counts[s.id] / counts.total) * LENGTH));
  // What the smallest arcs were given comes off the largest.
  const extra = lengths.reduce((a, b) => a + b, 0) - LENGTH;
  lengths[lengths.indexOf(Math.max(...lengths))] -= extra;
  const starts = lengths.map((_, i) => lengths.slice(0, i).reduce((a, b) => a + b, 0));

  return (
    <div className="relative shrink-0 w-[104px] h-[104px] min-[360px]:w-[132px] min-[360px]:h-[132px] sm:w-40 sm:h-40">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden>
        {parts.map((s, i) => (
          <circle
            key={s.id}
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeDasharray={`${lengths[i] - gap} ${LENGTH}`}
            strokeDashoffset={-starts[i]}
            style={{ stroke: s.color }}
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[24px] min-[360px]:text-[28px] sm:text-[34px] leading-none font-bold tracking-[-0.04em] text-ink tnum">{coveragePercent(counts)}%</span>
        <span className="type-caption text-muted mt-1">{caption}</span>
      </div>
    </div>
  );
}

// The same for one topic, as a bar.
export function CoverageBar({ counts }: { counts: CoverageCounts }) {
  return (
    <span className="flex w-full h-1.5 gap-px rounded-full overflow-hidden" aria-hidden>
      {COVERAGE_STATES.map(
        (s) => counts[s.id] > 0 && <span key={s.id} className="min-w-1" style={{ flexGrow: counts[s.id], flexBasis: 0, backgroundColor: s.color }} />,
      )}
    </span>
  );
}
