'use client';

import { useSyncExternalStore } from 'react';
import { SNOW_KEY } from './snowScript';
import type { Saved } from './snowPlay';

// The winter look: falling snow, and snow lying on home's cards to roll balls
// and build snowmen from (lib/snowPlay). December to February only; the learner can turn it off.

const PLAY_KEY = 'avtofast_snowman';
const TAUGHT_KEY = 'avtofast_snow_taught';

export interface SnowState {
  winter: boolean;
  on: boolean;
}

const NONE: SnowState = { winter: false, on: false };

let state: SnowState | null = null;
const listeners = new Set<() => void>();

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function snapshot(): SnowState {
  if (!state) {
    const attr = document.documentElement.dataset.snow;
    state = attr ? { winter: true, on: attr === 'on' } : NONE;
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
  update({ on });
}

// What the learner has built, kept for the day: tomorrow the snow is fresh.
export function keptSnow(): { day: string; snow: Saved | null } {
  const day = today();
  try {
    const [on, json] = (localStorage.getItem(PLAY_KEY) ?? '').split('|');
    const snow = on === day && json?.startsWith('{') ? (JSON.parse(json) as Saved) : null;
    return { day, snow: Array.isArray(snow?.stacks) ? snow : null };
  } catch {
    return { day, snow: null };
  }
}

export function keepSnow(snow: Saved) {
  store(PLAY_KEY, `${today()}|${JSON.stringify(snow)}`);
}

// 0: has never rolled a ball, 1: has, 2: has built a snowman. The hints stop.
let taught: number | null = null;
export function snowTaught(): number {
  if (taught === null) {
    try {
      taught = Number(localStorage.getItem(TAUGHT_KEY)) || 0;
    } catch {
      taught = 0;
    }
  }
  return taught;
}

export function teachSnow(level: number) {
  if (level <= snowTaught()) return;
  taught = level;
  store(TAUGHT_KEY, String(level));
}
