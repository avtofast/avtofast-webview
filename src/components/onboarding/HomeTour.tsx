'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { useT, type MessageKey } from '@/i18n';
import { DEFAULT_DAILY, DEFAULT_WHEN, readGoal, saveGoal, type ExamWhenId } from '@/lib/goal';
import { setTour, useTour } from '@/lib/tour';
import { WhenPicker } from '@/components/learning/GoalPicker';
import { LanguagePicker } from '@/components/learning/LanguagePicker';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';

// Parts of home the tour points at, marked `data-tour` where they are drawn.
type Stop = 'readiness' | 'mistakes' | 'exam' | 'next';
const STOPS: Stop[] = ['readiness', 'mistakes', 'exam', 'next'];

const RING = 6; // px of light around the part shown
const GAP = 12; // between that and the words
const EDGE = 12; // from the words to the screen's edge
const WORDS = 380; // the widest they get

// A new learner's first minute: the language and the exam date, then a walk
// around home itself. Waits until nothing else is open over home.
export function HomeTour({ ready }: { ready: boolean }) {
  const { dashboard, learning, practiceRequest, signDrill, twinsOpen, diagnosticOpen, battleOpen, premiumOpen, refresh } = useApp();
  const { haptic } = useTelegram();
  const { lang, setLanguage, t } = useT();
  const tour = useTour();
  const [greeted, setGreeted] = useState(false);
  const [when, setWhen] = useState<ExamWhenId>(DEFAULT_WHEN);

  // New is someone with nothing answered at all, whatever the device.
  useEffect(() => {
    if (tour !== 'unknown' || !dashboard || !learning) return;
    const fresh = !learning.diagnostic && dashboard.xp === 0 && learning.groups.every((g) => g.answered === 0);
    setTour(fresh ? 'due' : 'done');
  }, [tour, dashboard, learning]);

  const end = useCallback(() => setTour('done'), []);

  const free = !practiceRequest && !signDrill && !twinsOpen && !diagnosticOpen && battleOpen === null && !premiumOpen;
  if (!ready || !free || (tour !== 'replay' && (tour !== 'due' || !learning))) return null;

  // Whoever has given a goal (in the browser's onboarding, or before the
  // placement test) chose the language on the same screens.
  if (tour === 'due' && !greeted && !readGoal()) {
    const start = () => {
      haptic('light');
      // Continuing confirms the preselected language too.
      setLanguage(lang);
      saveGoal({ when, daily: DEFAULT_DAILY })
        .then(refresh)
        .catch((err) => console.warn('onboarding not saved', err));
      setGreeted(true);
    };
    return (
      <BottomSheet
        isOpen
        onClose={end}
        title={t('tour.welcome')}
        footer={
          <Button block onClick={start}>
            {t('common.continue')}
          </Button>
        }
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2.5">
            <span className="type-label text-muted">{t('onb.langTitle')}</span>
            <LanguagePicker />
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="type-label text-muted">{t('goal.whenLabel')}</span>
            <WhenPicker when={when} onWhen={setWhen} />
          </div>
        </div>
      </BottomSheet>
    );
  }

  return <Walk onEnd={end} />;
}

function Walk({ onEnd }: { onEnd: () => void }) {
  const { learning, openDiagnostic } = useApp();
  const { haptic } = useTelegram();
  const { t } = useT();
  const [step, setStep] = useState(0);
  const light = useRef<HTMLButtonElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const stop = STOPS[step];
  const last = step === STOPS.length - 1;
  // Before the placement test there is no percentage yet, and the test is
  // where the tour leads.
  const placed = Boolean(learning?.diagnostic);

  const text: Record<Stop, [MessageKey, MessageKey]> = {
    readiness: ['tour.readyTitle', learning && learning.passProbability !== null ? 'tour.readyText' : 'tour.readyTextNew'],
    mistakes: ['tour.mistakesTitle', 'tour.mistakesText'],
    exam: ['tour.examTitle', 'tour.examText'],
    next: placed ? ['tour.nextTitle', 'tour.nextText'] : ['tour.startTitle', 'tour.startText'],
  };

  const forward = () => {
    if (!last) {
      haptic('light');
      setStep(step + 1);
      return;
    }
    onEnd();
    if (placed) haptic('light');
    else openDiagnostic();
  };
  const skip = () => {
    haptic('light');
    onEnd();
  };

  // The page underneath stays put; only the tour moves it, and leaves it at
  // the top.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
  }, []);

  // The light glides from one part to the next and keeps to it while the page
  // scrolls, the phone turns or home's numbers arrive.
  const at = useRef<{ x: number; y: number; w: number; h: number; r: number } | null>(null);
  useLayoutEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The exam tab is in the header on a wide screen and at the bottom of a
    // phone's: the one that is drawn.
    const find = () => [...document.querySelectorAll<HTMLElement>(`[data-tour="${stop}"]`)].find((el) => el.offsetWidth > 0);
    let seen = '';
    let frame = 0;
    let before = performance.now();

    const place = (now: number) => {
      frame = requestAnimationFrame(place);
      const el = find();
      const ring = light.current;
      const box = words.current;
      if (!el || !ring || !box) return;
      const view = { w: document.documentElement.clientWidth, h: window.innerHeight };
      const wide = Math.min(WORDS, view.w - EDGE * 2);
      box.style.width = `${wide}px`;
      const tall = box.offsetHeight;
      const fixed = Boolean(el.closest('nav'));

      // Bring the part and its words into view together, once per layout.
      const layout = [view.w, view.h, tall, el.offsetHeight].join();
      if (!fixed && layout !== seen) {
        const y = el.getBoundingClientRect().top;
        const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
        const both = el.offsetHeight + RING * 2 + GAP + tall;
        const top = Math.max(header + RING + 8, (view.h + header - both) / 2);
        window.scrollTo({ top: window.scrollY + y - top, behavior: 'instant' });
      }
      seen = layout;

      const r = el.getBoundingClientRect();
      const goal = {
        x: r.left - RING,
        y: r.top - RING,
        w: r.width + RING * 2,
        h: r.height + RING * 2,
        r: (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) + RING,
      };
      const k = calm || !at.current ? 1 : 1 - Math.exp(-Math.min(now - before, 64) / 70);
      before = now;
      const from = at.current ?? goal;
      const mix = (a: number, b: number) => (Math.abs(b - a) < 0.5 ? b : a + (b - a) * k);
      const p = { x: mix(from.x, goal.x), y: mix(from.y, goal.y), w: mix(from.w, goal.w), h: mix(from.h, goal.h), r: mix(from.r, Math.min(goal.r, goal.h / 2)) };
      at.current = p;
      ring.style.transform = `translate(${p.x}px, ${p.y}px)`;
      ring.style.width = `${p.w}px`;
      ring.style.height = `${p.h}px`;
      ring.style.borderRadius = `${p.r}px`;

      // Under the part, or over it where there is no room below; on a screen
      // too short for both, the words win.
      const under = goal.y + goal.h + GAP;
      const over = goal.y - GAP - tall;
      const y = under + tall <= view.h - EDGE ? under : over >= EDGE ? over : view.h - EDGE - tall;
      const x = Math.min(Math.max(goal.x + goal.w / 2 - wide / 2, EDGE), view.w - EDGE - wide);
      box.style.transform = `translate(${x}px, ${y}px)`;
      box.style.visibility = 'visible';
    };
    place(before);
    words.current?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(frame);
  }, [stop]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      skip();
      return;
    }
    if (e.key === 'Enter' && e.target === words.current) forward();
    if (e.key !== 'Tab') return;
    // Focus stays on the tour's own buttons.
    const own = [...(words.current?.querySelectorAll('button') ?? [])];
    const i = own.indexOf(document.activeElement as HTMLButtonElement);
    e.preventDefault();
    own[e.shiftKey ? (i <= 0 ? own.length - 1 : i - 1) : (i + 1) % own.length]?.focus();
  };

  const [title, body] = text[stop];
  return createPortal(
    <div className="fixed inset-0 z-[60] overflow-hidden touch-none animate-fade-in" role="dialog" aria-modal="true" aria-label={t('tour.aria')} onKeyDown={onKeyDown}>
      {/* The part itself can be tapped to go on. */}
      <button ref={light} type="button" tabIndex={-1} aria-hidden onClick={forward} className="tour-light absolute left-0 top-0 cursor-pointer" />
      <div ref={words} tabIndex={-1} style={{ visibility: 'hidden' }} className="outline-none absolute left-0 top-0 flex flex-col gap-4 p-5 rounded-card bg-surface shadow-float">
        <div key={stop} className="flex flex-col gap-1 animate-fade-in" aria-live="polite">
          <span className="type-caption text-muted tnum">{t('onb.step', { n: step + 1, total: STOPS.length })}</span>
          <h2 className="type-h2 text-ink">{t(title)}</h2>
          <p className="type-body text-body">{t(body)}</p>
        </div>
        <div className="flex items-center gap-2">
          {!(last && placed) && (
            <Button variant="ghost" size="md" className="-ml-3 !px-3 shrink-0" onClick={skip}>
              {t('tour.skip')}
            </Button>
          )}
          <Button size="md" className="flex-1 min-w-0" onClick={forward}>
            {!last ? t('tour.next') : placed ? t('tour.done') : t('tour.start')}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
