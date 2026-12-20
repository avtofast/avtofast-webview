'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/services/api';
import { useT, type Lang } from '@/i18n';
import { signGroupTitle } from '@/data/categories';
import type { RoadSignGroup } from '@/types';

// Signs change only when the reference is re-imported: one load per visit and
// language, shared by the sign reference, the sign drill and home.
const cache = new Map<Lang, RoadSignGroup[]>();
const inflight = new Map<Lang, Promise<RoadSignGroup[]>>();

function loadSigns(lang: Lang): Promise<RoadSignGroup[]> {
  const cached = cache.get(lang);
  if (cached) return Promise.resolve(cached);
  let p = inflight.get(lang);
  if (!p) {
    p = api
      .getRoadSigns()
      .then((g) => {
        cache.set(lang, g);
        return g;
      })
      .finally(() => {
        inflight.delete(lang);
      });
    inflight.set(lang, p);
  }
  return p;
}

export function useRoadSigns(): { groups: RoadSignGroup[] | null; error: boolean; retry: () => void } {
  const { lang } = useT();
  const [loaded, setLoaded] = useState<{ lang: Lang; groups: RoadSignGroup[] } | null>(() => {
    const g = cache.get(lang);
    return g ? { lang, groups: g } : null;
  });
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadSigns(lang)
      .then((g) => {
        if (!cancelled) {
          setLoaded({ lang, groups: g });
          setError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [lang, attempt]);

  // Sign names come in the asked language; group names only in Uzbek, so
  // ours stand in for them in Russian.
  const groups = useMemo(() => {
    if (!loaded || loaded.lang !== lang) return null;
    return loaded.groups.map((g) => ({ ...g, title: signGroupTitle(g.key, g.title, lang) }));
  }, [loaded, lang]);

  return { groups, error, retry: () => setAttempt((a) => a + 1) };
}
