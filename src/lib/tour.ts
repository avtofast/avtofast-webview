'use client';

import { useSyncExternalStore } from 'react';

// The walk around home for someone new, and the two short notes on their first
// question. Kept on the device. Only an account with nothing answered yet is
// new: for everyone else the tour opens from the profile alone.

const TOUR_KEY = 'avtofast_tour';
const NOTES_KEY = 'avtofast_notes';

// unknown: not decided yet (the learner's numbers are still loading).
// due: new here, to be shown once home is free. replay: asked for in the profile.
export type TourState = 'unknown' | 'due' | 'replay' | 'done';
export type NoteId = 'why' | 'media';

const NO_NOTES: NoteId[] = [];

let tour: TourState | null = null;
let notes: NoteId[] | null = null;
const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode: it lasts for this page load
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function tourState(): TourState {
  if (tour === null) {
    const kept = read(TOUR_KEY);
    tour = kept === 'due' || kept === 'done' ? kept : 'unknown';
  }
  return tour;
}

function pendingNotes(): NoteId[] {
  if (notes === null) {
    const kept = read(NOTES_KEY)?.split(',') ?? [];
    notes = (['why', 'media'] as const).filter((id) => kept.includes(id));
  }
  return notes;
}

export function setTour(next: Exclude<TourState, 'unknown'>) {
  tour = next;
  // A replay left half-way does not come back by itself.
  if (next !== 'replay') store(TOUR_KEY, next);
  if (next !== 'done') {
    notes = ['why', 'media'];
    store(NOTES_KEY, notes.join());
  }
  listeners.forEach((l) => l());
}

export function noteSeen(id: NoteId) {
  if (!pendingNotes().includes(id)) return;
  notes = pendingNotes().filter((n) => n !== id);
  store(NOTES_KEY, notes.join());
  listeners.forEach((l) => l());
}

export const useTour = (): TourState => useSyncExternalStore(subscribe, tourState, () => 'unknown');
export const useNotes = (): NoteId[] => useSyncExternalStore(subscribe, pendingNotes, () => NO_NOTES);
