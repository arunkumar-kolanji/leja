/** An expected, user-facing error (bad input, locked content, wrong password…). */
export class AppError extends Error {
  constructor(message: string, public code: 'invalid' | 'unauthorized' | 'forbidden' | 'not-found' | 'conflict' | 'unavailable' = 'invalid') {
    super(message);
    this.name = 'AppError';
  }
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong.';
}
