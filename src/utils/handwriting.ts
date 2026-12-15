/**
 * Japanese handwriting recognition.
 *
 * There is no reliable Japanese handwriting model small enough to bundle into a web page,
 * so LeJa sends the stroke data (x/y/time points — never an image) from the browser
 * directly to Google Input Tools' handwriting engine, the recogniser behind Google's
 * handwriting keyboards. It needs no key or backend, but it is not an officially
 * supported public API and may change or be rate-limited. If it fails, the Write page
 * says so instead of pretending to grade.
 */
import { AppError } from './errors';

/** One stroke: parallel arrays of x, y and t (ms). */
export type Stroke = [number[], number[], number[]];

export interface InkRequest {
  strokes: Stroke[];
  width: number;
  height: number;
}

const ENDPOINT = 'https://inputtools.google.com/request?ime=handwriting&app=leja&cs=1&oe=UTF-8';
const MAX_POINTS = 20_000;

function clean(strokes: Stroke[]): Stroke[] {
  let total = 0;
  return strokes.slice(0, 120).map(([xs, ys, ts]) => {
    total += xs.length;
    if (total > MAX_POINTS) throw new AppError('Too much ink — clear the box and write the character again.');
    const r = (v: number) => (Number.isFinite(v) ? Math.round(v) : 0);
    return [xs.map(r), ys.map(r), ts && ts.length === xs.length ? ts.map(r) : xs.map((_, i) => i * 10)];
  });
}

/** Returns candidate strings (best first) for each ink request. */
export async function recognizeHandwriting(requests: InkRequest[]): Promise<string[][]> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AppError('Handwriting recognition needs an internet connection. Reconnect and press Submit again.', 'unavailable');
  }
  const body = {
    options: 'enable_pre_space',
    requests: requests.map((r) => ({
      writing_guide: { writing_area_width: Math.round(r.width), writing_area_height: Math.round(r.height) },
      ink: clean(r.strokes),
      language: 'ja',
      max_num_results: 10,
      max_completions: 0,
    })),
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as unknown[];
    if (data[0] !== 'SUCCESS' || !Array.isArray(data[1])) throw new Error('Unexpected response');
    return (data[1] as unknown[][]).map((entry) => (Array.isArray(entry?.[1]) ? (entry[1] as string[]) : []));
  } catch (err) {
    console.warn('[leja] handwriting recognition failed:', (err as Error).message);
    throw new AppError(
      'The handwriting recognition service could not be reached, so your answer was not graded. Check your connection (or any content blocker) and press Submit again.',
      'unavailable',
    );
  } finally {
    clearTimeout(timer);
  }
}
