import React from 'react';

// The day's lesson as segments, one for each part: green is done, blue is the
// part that comes now.
export function LessonBar({ total, finished, current, label }: { total: number; finished: number; current?: number; label: string }) {
  return (
    <div className="flex gap-1.5 w-full" role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-2 flex-1 rounded-full ${i < finished ? 'bg-success' : i + 1 === current ? 'bg-brand' : 'bg-surface-3'}`} />
      ))}
    </div>
  );
}
