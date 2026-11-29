import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

/** Marks a request that was already retried once after a token refresh (prevents loops). */
const RETRIED = new HttpContextToken<boolean>(() => false);

const PUBLIC_API = /\/api\/(users\/(login|register|refresh)|forgetPassword\/)/;
const needsAuth = (url: string) => url.includes('/api/') && !PUBLIC_API.test(url);

/**
 * authInterceptor (functional interceptor, registered with provideHttpClient(withInterceptors([...])))
 *  - attaches "Authorization: Bearer <accessToken>" to API calls
 *  - refreshes the access token shortly before it expires
 *  - on a 401, refreshes once and retries the original request
 *  - if refreshing fails, signs the user out and sends them to /login
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!needsAuth(req.url)) return next(req);

  const auth = inject(AuthService);
  const token = auth.accessToken();
  if (!token) return next(req);

  const withToken = (t: string) => req.clone({ setHeaders: { Authorization: `Bearer ${t}` } });

  // 1) proactive refresh if the token is about to expire
  const first$ = auth.isExpired(token, environment.refreshSkewSeconds) && auth.refreshToken()
    ? auth.refresh().pipe(catchError(() => of(token)), switchMap(t => next(withToken(t))))
    : next(withToken(token));

  // 2) reactive refresh on 401 (once)
  return first$.pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || req.context.get(RETRIED)) return throwError(() => err);
      if (!auth.refreshToken()) { auth.sessionExpired(); return throwError(() => err); }

      return auth.refresh().pipe(
        catchError(() => { auth.sessionExpired(); return throwError(() => err); }),
        switchMap(t => next(withToken(t).clone({ context: req.context.set(RETRIED, true) }))),
      );
    }),
  );
};
