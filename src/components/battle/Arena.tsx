'use client';

import React from 'react';
import { User } from 'lucide-react';
import { useT } from '@/i18n';

// One screen of the arena: a slim top row, the body, and what to do next at
// the bottom, where the thumb is.
export function ArenaPage({
  top,
  footer,
  center = false,
  width = 'max-w-md',
  children,
}: {
  top?: React.ReactNode;
  footer?: React.ReactNode;
  center?: boolean;
  width?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="shrink-0 safe-top">
        <div className={`w-full ${width} mx-auto px-4 h-14 flex items-center gap-1`}>{top}</div>
      </header>
      <div className="flex-1 overflow-y-auto overscroll-contain no-scrollbar">
        <div className={`w-full ${width} mx-auto px-4 pb-6 flex flex-col ${center ? 'min-h-full justify-center' : ''} animate-rise-in`}>{children}</div>
      </div>
      {footer && (
        <footer className="shrink-0 safe-bottom">
          <div className={`w-full ${width} mx-auto px-4 pt-3 flex flex-col gap-2.5`}>{footer}</div>
        </footer>
      )}
    </>
  );
}

// A player's face: the first letter of the name, or a figure for a guest.
export function Face({ name, color, size, ring }: { name?: string; color: string; size: number; ring?: string }) {
  const letter = name ? [...name][0].toUpperCase() : '';
  return (
    <span
      aria-hidden
      className="shrink-0 rounded-full flex items-center justify-center text-white font-bold"
      style={{ width: size, height: size, background: color, fontSize: size * 0.42, boxShadow: ring ? `0 0 0 ${Math.max(3, size * 0.06)}px ${ring}` : undefined }}
    >
      {letter || <User style={{ width: size * 0.5, height: size * 0.5 }} />}
    </span>
  );
}

// What to call the rival: a guest has no name.
export function useRivalName() {
  const { t } = useT();
  return (name?: string) => name || t('battle.guest');
}
