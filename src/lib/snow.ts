'use client';

import { useSyncExternalStore } from 'react';
import { SNOW_KEY } from './snowScript';

// The winter look: falling snow, snow lying on home's cards, and the snowman
// built from it. December to February only; the learner can turn it off.

const SNOWMAN_KEY = 'avtofast_snowman';

// 0: a small snowball, 1 and 2: balls stacked, 3: the snowman is ready.
export const SNOWMAN_READY = 3;

export interface SnowState {
  winter: boolean;
  on: boolean;
  snowman: number;
}

const NONE: SnowState = { winter: false, on: false, snowman: 0 };

let state: SnowState | null = null;
const listeners = new Set<() => void>();

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// A new snowman every day.
function storedSnowman(): number {
  try {
    const [day, stage] = (localStorage.getItem(SNOWMAN_KEY) ?? '').split('|');
    return day === today() ? Math.min(SNOWMAN_READY, Math.max(0, Number(stage) || 0)) : 0;
  } catch {
    return 0;
  }
}

function snapshot(): SnowState {
  if (!state) {
    const attr = document.documentElement.dataset.snow;
    state = attr ? { winter: true, on: attr === 'on', snowman: storedSnowman() } : NONE;
  }
  return state;
}

function update(next: Partial<SnowState>) {
  state = { ...snapshot(), ...next };
  listeners.forEach((l) => l());
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode: it lasts for this page load
  }
}

export function useSnow(): SnowState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    snapshot,
    () => NONE,
  );
}

export function setSnow(on: boolean) {
  document.documentElement.dataset.snow = on ? 'on' : 'off';
  store(SNOW_KEY, on ? 'on' : 'off');
  if (on) lyingSince = Date.now();
  update({ on });
}

// The snow on the cards deepens with time. It is a CSS animation; this is how
// far it already is, so that coming back to home does not start it over.
let lyingSince: number | null = null;
export function snowLyingFor(): number {
  lyingSince ??= Date.now();
  return Date.now() - lyingSince;
}

// Takes snow off the cards and puts it on the snowman.
export function growSnowman(): number {
  const snowman = Math.min(SNOWMAN_READY, snapshot().snowman + 1);
  lyingSince = Date.now();
  store(SNOWMAN_KEY, `${today()}|${snowman}`);
  update({ snowman });
  return snowman;
}
