import { useEffect, useState } from 'react';

const TICK_MS = 500;

/** Counts down with the clock of the server, so a wrong clock on the phone changes nothing. */
export function useSecondsLeft(endsAt: string, clockOffsetMs: number): number {
  const [browserTime, setBrowserTime] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setBrowserTime(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const serverTime = browserTime + clockOffsetMs;
  return Math.max(0, Math.ceil((Date.parse(endsAt) - serverTime) / 1000));
}
