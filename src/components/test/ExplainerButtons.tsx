'use client';

import React from 'react';
import { Headphones, Image as ImageIcon, Lock, Pause, Play } from 'lucide-react';
import type { SpokenPlayer } from '@/components/test/AudioExplanation';
import { useT } from '@/i18n';

interface RoundButtonProps {
  label: string;
  // The free days are over: a tap opens the subscription sheet.
  locked: boolean;
  active?: boolean;
  // How much has played, 0 to 1. Drawn as a ring.
  progress?: number;
  onClick: () => void;
  children: React.ReactNode;
}

function RoundButton({ label, locked, active = false, progress, onClick, children }: RoundButtonProps) {
  const name = locked ? `${label}. Premium` : label;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={name}
      title={name}
      className={`relative shrink-0 w-[52px] h-[52px] rounded-full flex items-center justify-center transition-colors pressable focus-ring cursor-pointer animate-fade-in ${
        active ? 'bg-brand text-white' : 'bg-brand/12 text-brand-text'
      }`}
    >
      {children}
      {active && progress !== undefined && (
        <svg viewBox="0 0 60 60" className="absolute -inset-1 -rotate-90 pointer-events-none" aria-hidden>
          <circle
            cx="30"
            cy="30"
            r="28.5"
            pathLength={100}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="100"
            strokeDashoffset={100 - progress * 100}
            className="transition-[stroke-dashoffset] duration-300 ease-linear"
          />
        </svg>
      )}
      {locked && (
        <span className="absolute -right-0.5 -bottom-0.5 w-5 h-5 rounded-full bg-ink text-canvas ring-2 ring-canvas flex items-center justify-center">
          <Lock className="w-2.5 h-2.5" strokeWidth={2.5} />
        </span>
      )}
    </button>
  );
}

// The two ends of the bottom bar on a question whose explanation is recorded:
// headphones on the left, play on the right, before the answer and after it.
export function AudioButton({ locked, player, onClick }: { locked: boolean; player: SpokenPlayer; onClick: () => void }) {
  const { t } = useT();
  return (
    <RoundButton label={player.playing ? t('explainer.pause') : t('explainer.listen')} locked={locked} active={player.playing} progress={player.progress} onClick={onClick}>
      {player.playing ? <Pause className="w-[22px] h-[22px] fill-current" /> : <Headphones className="w-[22px] h-[22px]" />}
    </RoundButton>
  );
}

export function VideoButton({ locked, open, onClick }: { locked: boolean; open: boolean; onClick: () => void }) {
  const { t } = useT();
  return (
    <RoundButton label={open ? t('media.image') : t('explainer.watch')} locked={locked} active={open} onClick={onClick}>
      {open ? <ImageIcon className="w-[22px] h-[22px]" /> : <Play className="w-[22px] h-[22px] ml-0.5 fill-current" />}
    </RoundButton>
  );
}
