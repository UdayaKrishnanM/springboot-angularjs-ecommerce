import { HttpErrorResponse } from '@angular/common/http';

/**
 * Turns any backend error shape into one readable sentence:
 *  - plain text body                ("Email already registered")
 *  - GlobalExceptionHandler JSON    ({status, message, timestamp})
 *  - validation failure             ({error: 'Validation failed', fields: {...}})
 */
function body(err: HttpErrorResponse): any {
  const e = err.error;
  if (typeof e === 'string') {
    try { return JSON.parse(e); } catch { return e; } // responseType 'text' arrives as a string
  }
  return e;
}

export function apiErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (!(err instanceof HttpErrorResponse)) return fallback;
  if (err.status === 0) return "Can't reach the server. Is the backend running on port 8080?";
  const d = body(err);
  if (typeof d === 'string' && d.trim() && !d.trim().startsWith('<')) return d.trim();
  if (d?.fields) return Object.values<string>(d.fields).join(' ');
  if (d?.message) return d.message;
  if (err.status === 401) return 'Please sign in again.';
  if (err.status === 403) return "You don't have permission to do that.";
  if (err.status === 404) return 'Not found.';
  return `${fallback} (HTTP ${err.status})`;
}

/** field -> message map from a 400 "Validation failed" response, or null */
export function apiFieldErrors(err: unknown): Record<string, string> | null {
  if (!(err instanceof HttpErrorResponse)) return null;
  return body(err)?.fields ?? null;
}
