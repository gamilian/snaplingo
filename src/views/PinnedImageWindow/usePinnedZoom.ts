import { useCallback, useEffect, useLayoutEffect, useRef, useState, type SetStateAction } from 'react';

/** Accumulate input samples, then paint and resize once per display frame. */
export function usePinnedZoom(onFrame: (zoom: number) => void) {
  const [zoom, setValue] = useState(1);
  const target = useRef(1);
  const frame = useRef<number | null>(null);
  const apply = useRef(onFrame);
  useLayoutEffect(() => { apply.current = onFrame; }, [onFrame]);

  const cancel = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);
  useEffect(() => cancel, [cancel]);

  const setZoom = useCallback((value: SetStateAction<number>) => {
    cancel();
    target.current = typeof value === 'function' ? value(target.current) : value;
    setValue(target.current);
  }, [cancel]);

  const scheduleZoom = useCallback((value: SetStateAction<number>) => {
    const next = typeof value === 'function' ? value(target.current) : value;
    if (next === target.current) return;
    target.current = next;
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setValue(target.current);
      apply.current(target.current);
    });
  }, []);

  return { zoom, setZoom, scheduleZoom };
}
