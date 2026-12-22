'use client';

import React, { useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useT } from '@/i18n';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// The explanation read out in plain words, for when watching is not handy.
// Starts only on a tap: a phone that speaks by itself in a bus is a bug.
export function AudioExplanation({ src }: { src: string }) {
  const { t } = useT();
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(0);

  return (
    <button
      type="button"
      onClick={() => {
        const a = ref.current;
        if (!a) return;
        if (a.paused) a.play().catch((err) => console.warn('explainer: audio failed', err));
        else a.pause();
      }}
      className="flex items-center gap-3 w-full p-3 rounded-card bg-surface shadow-card text-left cursor-pointer focus-ring"
    >
      <span className="w-11 h-11 rounded-full bg-brand-tint text-brand-text flex items-center justify-center shrink-0">
        {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[15px] font-semibold text-ink">{playing ? t('explainer.pause') : t('explainer.listen')}</span>
          <span className="type-caption text-muted tabular-nums">{length > 0 ? clock(playing || at > 0 ? length - at : length) : ''}</span>
        </span>
        <span className="block h-1 mt-2 rounded-full bg-surface-3 overflow-hidden">
          <span className="block h-full rounded-full bg-brand origin-left" style={{ transform: `scaleX(${length ? at / length : 0})` }} />
        </span>
      </span>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setLength(e.currentTarget.duration)}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setAt(0)}
      />
    </button>
  );
}
