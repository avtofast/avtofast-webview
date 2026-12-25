'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, Pause, Play } from 'lucide-react';
import { useT } from '@/i18n';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export interface SpokenPlayer {
  playing: boolean;
  // Seconds, and the played share of the whole from 0 to 1.
  at: number;
  length: number;
  progress: number;
  toggle: () => void;
  pause: () => void;
}

// The explanation read out in plain words, for when watching is not handy.
// One player for a question, so the bar's button and the row in the sheet
// always show the same voice and two can never speak at once. It starts only
// on a tap: a phone that speaks by itself in a bus is a bug. `element` has to
// be on the page.
export function useSpokenAudio(url: string | undefined, onFailed: () => void): { player: SpokenPlayer; element: React.ReactNode } {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(0);

  // Another question, or none: silent and back at the start.
  useEffect(
    () => () => {
      setPlaying(false);
      setAt(0);
      setLength(0);
    },
    [url],
  );

  const pause = useCallback(() => ref.current?.pause(), []);
  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (!a.paused) return a.pause();
    a.play().catch((err: DOMException) => {
      // Paused again before it started: that is a choice, not a failure.
      if (err.name === 'AbortError') return;
      console.warn('explainer: audio failed', err);
      setPlaying(false);
      onFailed();
    });
  };

  return {
    player: { playing, at, length, progress: length ? at / length : 0, toggle, pause },
    element: url ? (
      <audio
        key={url}
        ref={ref}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => setLength(e.currentTarget.duration)}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setAt(0)}
      />
    ) : null,
  };
}

export function AudioExplanation({ player, onToggle }: { player: SpokenPlayer; onToggle: () => void }) {
  const { t } = useT();
  const { playing, at, length, progress } = player;
  return (
    <button
      type="button"
      onClick={onToggle}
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
          <span className="block h-full rounded-full bg-brand origin-left" style={{ transform: `scaleX(${progress})` }} />
        </span>
      </span>
    </button>
  );
}

// The same row with nothing free left: it leads to the subscription.
export function LockedAudio({ onClick }: { onClick: () => void }) {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 w-full p-3 rounded-card bg-surface shadow-card text-left cursor-pointer focus-ring"
    >
      <span className="w-11 h-11 rounded-full bg-brand-tint text-brand-text flex items-center justify-center shrink-0">
        <Lock className="w-5 h-5" />
      </span>
      <span className="flex-1 min-w-0 text-[15px] font-semibold text-ink">{t('explainer.listen')}</span>
      <span className="type-caption font-semibold text-brand-text">Premium</span>
    </button>
  );
}
