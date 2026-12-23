import { useEffect, useState } from 'react';

/**
 * The current time, refreshed every `intervalMs`, so countdowns and "ago" labels stay
 * true without reading the clock during render.
 * @param {number} [intervalMs]
 */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
