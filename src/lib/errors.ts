/**
 * Extracts a human-readable message from Supabase PostgrestError objects,
 * standard Error instances and unknown thrown values.
 */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim() !== '') return message;
  }
  if (err instanceof Error && err.message.trim() !== '') return err.message;
  return fallback;
}

/** Returns true when a Supabase/PostgreSQL error is a unique constraint violation (23505). */
export function isUniqueViolation(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: unknown }).code === '23505',
  );
}
