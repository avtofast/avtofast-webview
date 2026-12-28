import { useEffect, useState } from 'react';

// The page's clock (performance.now), a few times a second.
export function useNow(everyMs = 200): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}
