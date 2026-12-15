/**
 * Japanese handwriting recognition.
 *
 * The default provider is Google Input Tools' handwriting engine, which recognises
 * online ink (stroke coordinates + timing) for hiragana, katakana and kanji — the same
 * technology behind Google's handwriting keyboards. It needs no API key but is not an
 * officially supported public API; for production, implement `HandwritingProvider`
 * against a service you have an agreement with (or a self-hosted model) and set
 * HANDWRITING_PROVIDER accordingly.
 */
import { config } from './env';
import { HttpError } from './auth';

/** One stroke: parallel arrays of x, y and t (ms). */
export type Stroke = [number[], number[], number[]];

export interface InkRequest {
  strokes: Stroke[];
  width: number;
  height: number;
}

export interface HandwritingProvider {
  /** Returns candidate strings (best first) for each ink request. */
  recognize(requests: InkRequest[]): Promise<string[][]>;
}

class GoogleInputToolsProvider implements HandwritingProvider {
  async recognize(requests: InkRequest[]): Promise<string[][]> {
    const body = {
      options: 'enable_pre_space',
      requests: requests.map((r) => ({
        writing_guide: { writing_area_width: Math.round(r.width), writing_area_height: Math.round(r.height) },
        ink: r.strokes,
        language: 'ja',
        max_num_results: 10,
        max_completions: 0,
      })),
    };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch(config.handwritingEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as unknown[];
      if (data[0] !== 'SUCCESS' || !Array.isArray(data[1])) throw new Error('Unexpected response');
      return (data[1] as unknown[][]).map((entry) => (Array.isArray(entry?.[1]) ? (entry[1] as string[]) : []));
    } catch (err) {
      console.error('[handwriting] recognition failed:', (err as Error).message);
      throw new HttpError(503, 'The handwriting recognition service is unavailable right now. Please try again in a moment.');
    } finally {
      clearTimeout(timer);
    }
  }
}

class DisabledProvider implements HandwritingProvider {
  async recognize(): Promise<string[][]> {
    throw new HttpError(503, 'Handwriting recognition is not configured on this server (HANDWRITING_PROVIDER=none).');
  }
}

export const handwriting: HandwritingProvider =
  config.handwritingProvider === 'none' ? new DisabledProvider() : new GoogleInputToolsProvider();

const MAX_POINTS = 20_000;

/** Validate untrusted stroke data from the client. */
export function sanitizeStrokes(input: unknown): Stroke[] {
  if (!Array.isArray(input)) throw new HttpError(400, 'Invalid strokes.');
  let total = 0;
  return input.slice(0, 120).map((s) => {
    if (!Array.isArray(s) || s.length < 2) throw new HttpError(400, 'Invalid stroke.');
    const [xs, ys, ts] = s as unknown[][];
    if (!Array.isArray(xs) || !Array.isArray(ys) || xs.length !== ys.length) throw new HttpError(400, 'Invalid stroke.');
    total += xs.length;
    if (total > MAX_POINTS) throw new HttpError(413, 'Too much ink.');
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0);
    const tArr = Array.isArray(ts) && ts.length === xs.length ? ts.map(num) : xs.map((_, i) => i * 10);
    return [xs.map(num), ys.map(num), tArr] as Stroke;
  });
}
