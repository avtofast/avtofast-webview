'use client';

import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { useT, type Lang } from '@/i18n';
import type { NumberGroup } from '@/types';

// The list changes only with a new version of the server: one load per visit
// and language, shared by home and the numbers themselves.
const cache = new Map<Lang, Promise<NumberGroup[]>>();

function load(lang: Lang): Promise<NumberGroup[]> {
  let p = cache.get(lang);
  if (!p) {
    p = api.getNumbers();
    // One that failed is asked for again.
    p.catch(() => cache.delete(lang));
    cache.set(lang, p);
  }
  return p;
}

export function useNumbers(): { groups: NumberGroup[] | null; error: boolean; retry: () => void } {
  const { lang } = useT();
  const [state, setState] = useState<{ lang: Lang; groups: NumberGroup[] | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    load(lang).then(
      (groups) => !cancelled && setState({ lang, groups }),
      () => !cancelled && setState({ lang, groups: null }),
    );
    return () => {
      cancelled = true;
    };
  }, [lang, attempt]);

  const now = state?.lang === lang ? state : null;
  return {
    groups: now?.groups ?? null,
    error: !!now && !now.groups,
    retry: () => {
      setState(null);
      setAttempt((a) => a + 1);
    },
  };
}
