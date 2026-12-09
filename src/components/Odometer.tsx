import { useEffect, useRef, useState } from 'react';
import { num } from '../format';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts up once when it becomes active. Text content only; no layout animation. */
export function Odometer({ value, active = true, duration = 750 }: { value: number; active?: boolean; duration?: number }) {
  const [shown, setShown] = useState(() => (reduced() ? value : 0));
  const done = useRef(false);

  useEffect(() => {
    if (!active || done.current) return;
    if (reduced()) {
      setShown(value);
      done.current = true;
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(value * eased);
      if (k < 1) raf = requestAnimationFrame(tick);
      else done.current = true;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, value, duration]);

  return <span className="tabular">{num(shown)}</span>;
}
