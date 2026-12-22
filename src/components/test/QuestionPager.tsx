'use client';

import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '@/i18n';

interface QuestionPagerProps {
  // Position of the question on show; a change slides the new one in from the
  // side it lies on.
  index: number;
  // Left out where there is nothing on that side: the page then resists.
  onPrev?: () => void;
  onNext?: () => void;
  children: React.ReactNode;
}

const SLOP = 10; // px before a touch is a swipe or a scroll
const COMMIT = 56; // px that turn the page
const FLICK = 0.45; // px/ms that turn it sooner
const EASE = 'cubic-bezier(.32,.72,0,1)';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Questions turn like pages: a finger drags the question sideways and letting
// go moves to the neighbour. It listens on the whole question area
// (`data-question-scroll`), so the empty space under a short question swipes
// too. Vertical scrolling stays the browser's (`touch-action` in globals.css).
//
// A swipe is never the only way: the question numbers above do the same with a
// tap, and the arrow buttons and keys do on a wide screen.
export function QuestionPager({ index, onPrev, onNext, children }: QuestionPagerProps) {
  const page = useRef<HTMLDivElement | null>(null);
  const moves = useRef({ onPrev, onNext });
  useEffect(() => {
    moves.current = { onPrev, onNext };
  }, [onPrev, onNext]);

  const shown = useRef(index);
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = index;
    const el = page.current;
    if (!el || from === index) return;
    el.getAnimations().forEach((a) => a.cancel());
    el.style.transform = '';
    if (reducedMotion()) return;
    const x = index > from ? 36 : -36;
    el.animate([{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE });
  }, [index]);

  useEffect(() => {
    const el = page.current;
    const area = el?.closest<HTMLElement>('[data-question-scroll]');
    if (!el || !area) return;

    let touch: { id: number; x: number; y: number; at: number; sideways: boolean } | null = null;
    let dx = 0;

    const settle = () => {
      const from = el.style.transform;
      el.style.transform = '';
      if (from && !reducedMotion()) el.animate([{ transform: from }, { transform: 'none' }], { duration: 240, easing: EASE });
    };

    const down = (e: PointerEvent) => {
      // A video keeps its own sideways drag, for seeking.
      if (!e.isPrimary || e.pointerType === 'mouse' || (e.target as Element).closest('video')) return;
      touch = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, sideways: false };
      dx = 0;
    };

    const move = (e: PointerEvent) => {
      if (!touch || e.pointerId !== touch.id) return;
      dx = e.clientX - touch.x;
      const dy = e.clientY - touch.y;
      if (!touch.sideways) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.2) {
          touch = null;
          return;
        }
        touch.sideways = true;
      }
      const open = dx < 0 ? moves.current.onNext : moves.current.onPrev;
      el.style.transform = `translateX(${Math.round(open ? dx : dx * 0.18)}px)`;
    };

    const up = (e: PointerEvent) => {
      if (!touch || e.pointerId !== touch.id) return;
      const { sideways, at } = touch;
      touch = null;
      if (!sideways) return;
      // The finger started on an option; lifting it must not answer.
      const swallow = (c: MouseEvent) => {
        c.preventDefault();
        c.stopPropagation();
      };
      area.addEventListener('click', swallow, { capture: true });
      setTimeout(() => area.removeEventListener('click', swallow, { capture: true }), 60);

      settle();
      const flick = Math.abs(dx) / Math.max(1, e.timeStamp - at) > FLICK && Math.abs(dx) > 24;
      if (Math.abs(dx) >= COMMIT || flick) (dx < 0 ? moves.current.onNext : moves.current.onPrev)?.();
    };

    const cancel = () => {
      if (touch?.sideways) settle();
      touch = null;
    };

    area.addEventListener('pointerdown', down);
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerup', up);
    area.addEventListener('pointercancel', cancel);
    return () => {
      area.removeEventListener('pointerdown', down);
      area.removeEventListener('pointermove', move);
      area.removeEventListener('pointerup', up);
      area.removeEventListener('pointercancel', cancel);
    };
  }, []);

  return <div ref={page}>{children}</div>;
}

// What a phone's bottom bar says while there is nothing to press. It keeps the
// bar at button height, so a button arriving after a wrong answer moves
// nothing above it.
export function SwipeHint() {
  const { t } = useT();
  return (
    <p className="md:hidden flex-1 min-w-0 h-[52px] flex items-center justify-center gap-2 type-caption text-muted">
      <ChevronLeft className="w-4 h-4 text-faint shrink-0" aria-hidden />
      {t('question.swipe')}
      <ChevronRight className="w-4 h-4 text-faint shrink-0" aria-hidden />
    </p>
  );
}
