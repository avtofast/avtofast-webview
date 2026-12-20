'use client';

import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useRoadSigns } from './useRoadSigns';
import { drillCards, drillStats, loadProgress, type DrillProgress, type DrillStats } from '@/lib/signDrill';

// How far the learner is with the road signs, for the cards that invite them
// into the drill. Re-read from storage each time a drill closes.
export function useSignDrillStats(): DrillStats | null {
  const { signDrill } = useApp();
  const { groups } = useRoadSigns();
  const [progress, setProgress] = useState<DrillProgress | null>(null);
  const cards = useMemo(() => (groups ? drillCards(groups) : null), [groups]);

  useEffect(() => {
    if (signDrill || !cards) return;
    // Storage is read after mount: the server render has none.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProgress(loadProgress(cards));
  }, [signDrill, cards]);

  return useMemo(() => {
    if (!cards || !progress) return null;
    return drillStats(cards, progress);
  }, [cards, progress]);
}
