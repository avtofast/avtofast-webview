'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Hand } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { useT, type MessageKey } from '@/i18n';
import { keepSnow, keptSnow, snowTaught, teachSnow, useSnow } from '@/lib/snow';
import { useTour } from '@/lib/tour';
import { SnowWorld, type Ledge, type SnowEvent } from '@/lib/snowPlay';
import { drawPile, drawSeat, drawSpecks, drawStack, readPaint, signalOf } from './paint';

// Room drawn around the cards: above for a snowman, at the sides for its arms.
const ABOVE = 120;
const BELOW = 34;
const SIDE = 16;
// A finger that moved less than this was a tap.
const SLOP = 5;
const SIGNALS: MessageKey[] = ['winter.poseFront', 'winter.poseUp', 'winter.poseSide'];

interface TelegramSwipes {
  initData?: string;
  isVersionAtLeast?: (v: string) => boolean;
  enableVerticalSwipes?: () => void;
  disableVerticalSwipes?: () => void;
}

interface Handle {
  id: number;
  snowman: boolean;
}

// The world outlives the screen: leaving home and coming back finds the same
// snow and the same balls.
let kept: { day: string; world: SnowWorld; left: number } | null = null;

function openWorld(ledges: Ledge[]): SnowWorld {
  const saved = keptSnow();
  if (kept && kept.day === saved.day) {
    kept.world.setLedges(ledges, 1);
    kept.world.idle((Date.now() - kept.left) / 1000);
    return kept.world;
  }
  const world = new SnowWorld();
  world.maxR = window.innerWidth < 640 ? 18 : 21;
  world.setLedges(ledges, 0.5);
  if (saved.snow) world.load(saved.snow);
  kept = { day: saved.day, world, left: Date.now() };
  return world;
}

// Snow on home's top cards to play with. Rendered inside a `relative` box;
// the cards in it marked `data-snow-ledge` carry the snow. Hidden from screen
// readers except for a finished snowman, which is a button.
export function SnowPlay({ ready }: { ready: boolean }) {
  const { on } = useSnow();
  return on && ready ? <Play /> : null;
}

function Play() {
  const { showToast } = useApp();
  const { haptic } = useTelegram();
  const { t } = useT();
  const root = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLCanvasElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const handleEls = useRef(new Map<number, HTMLElement>());
  const [ledges, setLedges] = useState<Ledge[]>([]);
  const [handles, setHandles] = useState<Handle[]>([]);
  const [hint, setHint] = useState(() => snowTaught() === 0);
  // One thing to learn at a time: the snow waits for the tour of home.
  const toured = useTour() === 'done';
  const say = useRef({ showToast, haptic, t });
  useEffect(() => {
    say.current = { showToast, haptic, t };
  });
  const api = useRef<{ tap: (id: number) => void } | null>(null);

  useEffect(() => {
    const box = root.current!;
    const field = box.parentElement!;
    const canvas = near.current!;
    const sky = far.current!;
    const c = canvas.getContext('2d');
    const f = sky.getContext('2d');
    if (!c || !f) return;
    const cards = [...field.querySelectorAll<HTMLElement>('[data-snow-ledge]')];

    const measure = (): Ledge[] =>
      cards.map((el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 }));
    let paint = readPaint(box);
    let dpr = 1;
    let size = { w: 0, h: 0 };
    const world = openWorld(measure());
    world.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // --- drawing ---
    const draw = (dt: number) => {
      c.setTransform(dpr, 0, 0, dpr, SIDE * dpr, ABOVE * dpr);
      c.clearRect(-SIDE, -ABOVE, size.w, size.h);
      for (const s of world.stacks) if (s.mode === 'rest') drawStack(c, s, paint, dt);
      // Over the balls' feet: they stand in the snow, not on it.
      for (const p of world.piles) drawPile(c, world, p, paint);

      // What is in the hand or in the air may be anywhere on the screen.
      const loose = world.stacks.filter((s) => s.mode !== 'rest');
      if (!loose.length && !world.specks.length) {
        if (!sky.hidden) {
          sky.hidden = true;
          sky.width = 0;
        }
        return;
      }
      sky.hidden = false;
      const at = field.getBoundingClientRect();
      const w = Math.round(window.innerWidth * dpr);
      const h = Math.round(window.innerHeight * dpr);
      if (sky.width !== w) sky.width = w;
      if (sky.height !== h) sky.height = h;
      f.setTransform(1, 0, 0, 1, 0, 0);
      f.clearRect(0, 0, w, h);
      f.setTransform(dpr, 0, 0, dpr, at.left * dpr, at.top * dpr);
      const seat = world.held && !world.held.on ? world.seatFor(world.held) : null;
      if (seat) drawSeat(f, world.held!, seat, paint);
      for (const s of loose) drawStack(f, s, paint, dt);
      drawSpecks(f, world, paint);
    };

    // The invisible parts that catch the finger follow the balls. They are
    // not added or removed while one is held: its touch would be cut off.
    let known = '';
    const sync = () => {
      if (!world.held) {
        const now = world.stacks.filter((s) => s.mode === 'rest').map((s) => ({ id: s.id, snowman: s.age !== null }));
        const key = now.map((h) => `${h.id}${h.snowman}`).join();
        if (key !== known) {
          known = key;
          setHandles(now);
          keepSnow(world.save());
        }
      }
      for (const s of world.stacks) {
        const el = handleEls.current.get(s.id);
        if (!el) continue;
        const base = s.balls[0]!;
        const top = s.balls[s.balls.length - 1]!;
        const w = Math.max(44, base.r * 2 + 8);
        const y = top.y - top.r - (s.age !== null ? top.r * 0.8 : 4);
        const h = Math.max(44, base.y + base.r - y);
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.transform = `translate(${base.x - w / 2}px, ${base.y + base.r - h}px)`;
      }
    };

    // --- time: every frame while something moves, twice a second while the
    // snow only deepens, and not at all after that ---
    let frame = 0;
    let timer = 0;
    let last = 0;
    let seen = true;
    let wasLively = false;
    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(Math.max((now - last) / 1000, 0.001), 1 / 30);
      last = now;
      const at = field.getBoundingClientRect();
      world.view = { left: -at.left, right: window.innerWidth - at.left, bottom: window.innerHeight - at.top };
      world.step(dt);
      draw(dt);
      sync();
      wasLively = world.lively;
      if (!wasLively) keepSnow(world.save());
      next();
    };
    const next = () => {
      if (!seen || document.hidden || frame || timer) return;
      if (world.lively || wasLively) frame = requestAnimationFrame(tick);
      else if (world.deepening)
        timer = window.setTimeout(() => {
          timer = 0;
          world.idle(0.5);
          draw(0.5);
          sync();
          next();
        }, 500);
    };
    const wake = () => {
      clearTimeout(timer);
      timer = 0;
      if (frame) return;
      last = performance.now();
      wasLively = true;
      next();
    };

    const fit = () => {
      const now = measure();
      setLedges(now);
      world.setLedges(now, 1);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = { w: field.offsetWidth + SIDE * 2, h: Math.max(...now.map((l) => l.y)) + ABOVE + BELOW };
      canvas.style.width = `${size.w}px`;
      canvas.style.height = `${size.h}px`;
      canvas.width = Math.round(size.w * dpr);
      canvas.height = Math.round(size.h * dpr);
      draw(0);
      sync();
      wake();
    };

    // --- what happened, to the learner ---
    let explained = false;
    world.onEvent = (e: SnowEvent) => {
      const { haptic, showToast, t } = say.current;
      if (e === 'snowman') {
        haptic('success');
        showToast(t('winter.ready'));
        teachSnow(2);
      } else if (e === 'seat') {
        haptic('medium');
        if (snowTaught() < 2) showToast(t('winter.oneMore'));
      } else {
        haptic(e === 'burst' ? 'medium' : 'light');
      }
      if (e === 'ball') {
        setHint(false);
        teachSnow(1);
      }
    };

    // --- the hand ---
    const tg = (window as unknown as { Telegram?: { WebApp?: TelegramSwipes } }).Telegram?.WebApp;
    // Inside Telegram a pull down closes the app; not while a ball is held.
    const swipes = (allow: boolean) => {
      if (!tg?.initData || !tg.isVersionAtLeast?.('7.7')) return;
      if (allow) tg.enableVerticalSwipes?.();
      else tg.disableVerticalSwipes?.();
    };
    let press: { pointer: number; x: number; y: number; stack: number | null; touch: boolean } | null = null;
    const spot = (e: PointerEvent) => {
      const at = field.getBoundingClientRect();
      return { x: e.clientX - at.left, y: e.clientY - at.top };
    };
    const down = (e: PointerEvent) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-snow]');
      if (!el || e.button !== 0 || press) return;
      const at = spot(e);
      press = { pointer: e.pointerId, ...at, stack: el.dataset.snow ? Number(el.dataset.snow) : null, touch: e.pointerType !== 'mouse' };
      if (!press.touch) {
        box.setPointerCapture(e.pointerId);
        // no text selection while dragging
        e.preventDefault();
      }
    };
    const move = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.pointer) return;
      const at = spot(e);
      if (!world.held) {
        const dx = Math.abs(at.x - press.x);
        const dy = Math.abs(at.y - press.y);
        if (Math.hypot(dx, dy) < SLOP) return;
        // Up or down over the snow with a finger is the page scrolling.
        const took = press.stack !== null ? world.grab(press.stack, press.x, press.y) : (!press.touch || dx >= dy) && world.scoop(press.x, press.y);
        if (!took) return;
        swipes(false);
        box.dataset.holding = '';
        wake();
      }
      world.move(at.x, at.y);
    };
    const up = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.pointer) return;
      const { stack } = press;
      press = null;
      if (!world.held) {
        if (e.type === 'pointerup' && stack !== null) tap(stack);
        return;
      }
      const single = world.held.balls.length === 1;
      world.release();
      delete box.dataset.holding;
      swipes(true);
      wake();
      const { showToast, t } = say.current;
      if (single && !explained && snowTaught() < 2 && world.stacks.length === 1 && world.stacks[0]!.mode === 'rest') {
        explained = true;
        showToast(t('winter.stack'));
      }
    };
    const tap = (id: number) => {
      if (world.signal(id) === null) return;
      const s = world.stacks.find((k) => k.id === id)!;
      const { haptic, showToast, t } = say.current;
      haptic('light');
      showToast(t(SIGNALS[signalOf(s)]!));
      wake();
    };
    api.current = { tap };

    const resize = new ResizeObserver(fit);
    [field, ...cards].forEach((el) => resize.observe(el));
    const sight = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting || world.lively;
      if (seen) wake();
    });
    sight.observe(canvas);
    const theme = new MutationObserver(() => {
      paint = readPaint(box);
      draw(0);
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    const shown = () => !document.hidden && wake();
    document.addEventListener('visibilitychange', shown);
    box.addEventListener('pointerdown', down);
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    fit();

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if (world.held) {
        world.release();
        swipes(true);
      }
      // Whatever was in the air is gone with the screen.
      world.stacks = world.stacks.filter((s) => s.mode === 'rest');
      world.specks = [];
      world.onEvent = () => {};
      if (kept) kept.left = Date.now();
      keepSnow(world.save());
      api.current = null;
      resize.disconnect();
      sight.disconnect();
      theme.disconnect();
      document.removeEventListener('visibilitychange', shown);
      box.removeEventListener('pointerdown', down);
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerup', up);
      box.removeEventListener('pointercancel', up);
    };
  }, []);

  const track = (id: number) => (el: HTMLElement | null) => {
    if (el) handleEls.current.set(id, el);
    else handleEls.current.delete(id);
  };

  return (
    <div ref={root} className="snow-play" onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={near} aria-hidden className="absolute pointer-events-none" style={{ left: -SIDE, top: -ABOVE }} />
      {ledges.map((l, i) => (
        <div key={i} data-snow="" aria-hidden className="snow-strip" style={{ left: l.x, top: l.y - 20, width: l.w }} />
      ))}
      {handles.map((h) =>
        h.snowman ? (
          <button
            key={h.id}
            ref={track(h.id)}
            type="button"
            data-snow={h.id}
            aria-label={t('winter.signalAria')}
            // A pointer's tap is told from a drag above; this is the keyboard.
            onClick={(e) => e.detail === 0 && api.current?.tap(h.id)}
            className="snow-handle focus-ring rounded-xl"
          />
        ) : (
          <div key={h.id} ref={track(h.id)} data-snow={h.id} aria-hidden className="snow-handle" />
        ),
      )}
      {hint && toured && ledges[0] && (
        <span aria-hidden className="snow-hint" style={{ left: ledges[0].x + ledges[0].w * 0.3, top: ledges[0].y - 31 }}>
          <Hand className="w-3.5 h-3.5" />
          {t('winter.roll')}
        </span>
      )}
      {createPortal(<canvas ref={far} aria-hidden hidden width={0} className="snow-sky" />, document.body)}
    </div>
  );
}
