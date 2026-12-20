'use client';

import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import type { RoadSignGroup } from '@/types';

// Signs change only when the reference is re-imported: one load per visit,
// shared by the sign reference, the sign drill and home.
let cache: RoadSignGroup[] | null = null;
let inflight: Promise<RoadSignGroup[]> | null = null;

function loadSigns(): Promise<RoadSignGroup[]> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = api
      .getRoadSigns()
      .then((g) => {
        cache = g;
        return g;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function useRoadSigns(): { groups: RoadSignGroup[] | null; error: boolean; retry: () => void } {
  const [groups, setGroups] = useState<RoadSignGroup[] | null>(cache);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cache) return;
    let cancelled = false;
    loadSigns()
      .then((g) => {
        if (!cancelled) {
          setGroups(g);
          setError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return { groups, error, retry: () => setAttempt((a) => a + 1) };
}
