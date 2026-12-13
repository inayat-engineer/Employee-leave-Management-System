import { useCallback, useRef } from 'react';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Mouse-driven 3D tilt. Writes CSS variables instead of React state so
 * pointer moves never re-render the component tree.
 */
export function useTilt<T extends HTMLElement>(maxDeg = 8) {
  const ref = useRef<T | null>(null);

  const onPointerMove = useCallback(
    (event: React.PointerEvent<T>) => {
      const el = ref.current;
      if (!el || event.pointerType !== 'mouse' || prefersReducedMotion()) return;
      const rect = el.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      el.style.setProperty('--ry', `${(px - 0.5) * maxDeg * 2}deg`);
      el.style.setProperty('--rx', `${(0.5 - py) * maxDeg * 2}deg`);
      el.style.setProperty('--mx', `${px * 100}%`);
      el.style.setProperty('--my', `${py * 100}%`);
      el.style.setProperty('--shine', '1');
    },
    [maxDeg],
  );

  const onPointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--shine', '0');
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}

export function useReducedMotion() {
  return prefersReducedMotion();
}
