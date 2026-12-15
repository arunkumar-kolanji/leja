import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { HandwritingCell } from '../../shared/types';
import { cx } from './ui';

/** Ink is stored in a normalised 0–1000 space per cell, so it survives resizes. */
export const INK_SIZE = 1000;
export type Stroke = [number[], number[], number[]];

export interface HandwritingHandle {
  cells(): Stroke[][];
  clear(): void;
  undo(): void;
  isEmpty(): boolean;
  clearCells(indexes: number[]): void;
}

const STATUS_STYLE: Record<HandwritingCell['status'], string> = {
  correct: 'ring-4 ring-matcha/60',
  incorrect: 'ring-4 ring-err/60',
  missing: 'ring-4 ring-err/40',
  uncertain: 'ring-4 ring-kin/70',
};

export const HandwritingCanvas = forwardRef<HandwritingHandle, { count: number; results?: HandwritingCell[] | null; disabled?: boolean; onInk?: () => void }>(
  function HandwritingCanvas({ count, results, disabled, onInk }, ref) {
    const wrap = useRef<HTMLDivElement>(null);
    const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
    const strokes = useRef<Stroke[][]>(Array.from({ length: count }, () => []));
    const history = useRef<number[]>([]);
    const drawing = useRef<{ cell: number; stroke: Stroke; start: number } | null>(null);
    const [size, setSize] = useState(200);
    const [, force] = useState(0);

    useLayoutEffect(() => {
      strokes.current = Array.from({ length: count }, () => []);
      history.current = [];
      force((x) => x + 1);
    }, [count]);

    // Responsive cell size.
    useLayoutEffect(() => {
      const el = wrap.current;
      if (!el) return;
      const measure = () => {
        const w = el.clientWidth;
        const cols = Math.min(count, w < 420 ? 2 : w < 700 ? 3 : 4);
        const gap = 12;
        setSize(Math.max(120, Math.min(220, Math.floor((w - gap * (cols - 1)) / cols))));
      };
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }, [count]);

    const redraw = useCallback(
      (i: number) => {
        const c = canvases.current[i];
        if (!c) return;
        const dpr = window.devicePixelRatio || 1;
        if (c.width !== size * dpr) {
          c.width = size * dpr;
          c.height = size * dpr;
        }
        const ctx = c.getContext('2d')!;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, size, size);
        const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#1d1b19';
        ctx.strokeStyle = ink;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(5, size / 26);
        const k = size / INK_SIZE;
        for (const [xs, ys] of strokes.current[i] ?? []) {
          ctx.beginPath();
          ctx.moveTo(xs[0] * k, ys[0] * k);
          if (xs.length === 1) ctx.lineTo(xs[0] * k + 0.1, ys[0] * k + 0.1);
          for (let j = 1; j < xs.length; j++) ctx.lineTo(xs[j] * k, ys[j] * k);
          ctx.stroke();
        }
      },
      [size],
    );

    useEffect(() => {
      for (let i = 0; i < count; i++) redraw(i);
    });

    useImperativeHandle(ref, () => ({
      cells: () => strokes.current.map((s) => s.map(([x, y, t]) => [[...x], [...y], [...t]] as Stroke)),
      clear() {
        strokes.current = Array.from({ length: count }, () => []);
        history.current = [];
        force((x) => x + 1);
      },
      clearCells(indexes) {
        for (const i of indexes) strokes.current[i] = [];
        history.current = history.current.filter((h) => !indexes.includes(h));
        force((x) => x + 1);
      },
      undo() {
        const i = history.current.pop();
        if (i !== undefined) {
          strokes.current[i].pop();
          force((x) => x + 1);
        }
      },
      isEmpty: () => strokes.current.every((s) => s.length === 0),
    }));

    function point(e: React.PointerEvent<HTMLCanvasElement>) {
      const rect = e.currentTarget.getBoundingClientRect();
      const k = INK_SIZE / rect.width;
      return [Math.round((e.clientX - rect.left) * k), Math.round((e.clientY - rect.top) * k)];
    }

    function down(i: number, e: React.PointerEvent<HTMLCanvasElement>) {
      if (disabled) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const [x, y] = point(e);
      const stroke: Stroke = [[x], [y], [0]];
      drawing.current = { cell: i, stroke, start: performance.now() };
      strokes.current[i].push(stroke);
      redraw(i);
    }

    function move(e: React.PointerEvent<HTMLCanvasElement>) {
      const d = drawing.current;
      if (!d) return;
      const events = (e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) as PointerEvent[];
      const rect = e.currentTarget.getBoundingClientRect();
      const k = INK_SIZE / rect.width;
      for (const ev of events) {
        const x = Math.max(0, Math.min(INK_SIZE, Math.round((ev.clientX - rect.left) * k)));
        const y = Math.max(0, Math.min(INK_SIZE, Math.round((ev.clientY - rect.top) * k)));
        d.stroke[0].push(x);
        d.stroke[1].push(y);
        d.stroke[2].push(Math.round(performance.now() - d.start));
      }
      redraw(d.cell);
    }

    function up() {
      const d = drawing.current;
      if (!d) return;
      history.current.push(d.cell);
      drawing.current = null;
      onInk?.();
    }

    return (
      <div ref={wrap} className="flex w-full flex-wrap justify-center gap-3">
        {Array.from({ length: count }, (_, i) => {
          const r = results?.[i];
          return (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <canvas
                ref={(el) => {
                  canvases.current[i] = el;
                }}
                style={{ width: size, height: size }}
                className={cx('writing-cell cursor-crosshair rounded-2xl border-2 border-line transition', r && STATUS_STYLE[r.status], disabled && 'cursor-not-allowed')}
                onPointerDown={(e) => down(i, e)}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={up}
                aria-label={`Writing box ${i + 1} of ${count}`}
                role="img"
              />
              <span className="text-xs font-semibold text-muted">
                {r ? (
                  <span className={cx('jp text-base font-bold', r.status === 'correct' ? 'text-matcha' : r.status === 'uncertain' ? 'text-kin' : 'text-err')}>
                    {r.status === 'missing' ? 'empty' : r.recognized ?? '?'}
                  </span>
                ) : (
                  `Box ${i + 1}`
                )}
              </span>
            </div>
          );
        })}
      </div>
    );
  },
);
