import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { CurrentUser, JwtAuthResponse } from './models';

const KEYS = { access: 'tl.accessToken', refresh: 'tl.refreshToken', user: 'tl.user', device: 'tl.deviceId' };

/**
 * AuthService owns the JWT pair, the current user (GET /api/users/me) and this
 * browser's device registration (the backend allows max 2 devices per account).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private api = environment.apiBase;

  /** single-flight refresh: concurrent 401s share ONE refresh call */
  private refreshInFlight$: Observable<string> | null = null;

  readonly user = signal<CurrentUser | null>(this.read<CurrentUser>(KEYS.user));
  readonly isLoggedIn = computed(() => !!this.user() && !!this.accessToken());

  // ── storage helpers (localStorage may be unavailable, so always guard) ──
  private store(key: string, value: string | null): void {
    try {
      value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
    } catch { /* storage unavailable: app still works for this tab */ }
  }
  private read<T = string>(key: string): T | null {
    try {
      const v = localStorage.getItem(key);
      if (v === null) return null;
      return key === KEYS.user ? (JSON.parse(v) as T) : (v as unknown as T);
    } catch { return null; }
  }

  accessToken(): string | null { return this.read<string>(KEYS.access); }
  refreshToken(): string | null { return this.read<string>(KEYS.refresh); }

  hasRole(role: string): boolean {
    return (this.user()?.roles ?? '').split(',').map(r => r.trim()).includes(role);
  }
  isAdmin(): boolean { return this.hasRole('ROLE_ADMIN'); }
  isCustomer(): boolean { return this.hasRole('ROLE_USER'); }
  homeRoute(): string { return this.isAdmin() ? '/admin' : '/shop'; }

  /** true if the token is missing or expires within `skewSeconds` */
  isExpired(token: string | null, skewSeconds = 0): boolean {
    const claims = token ? this.decode(token) : null;
    if (!claims?.exp) return true;
    return claims.exp * 1000 - skewSeconds * 1000 <= Date.now();
  }

  private decode(token: string): { exp?: number; sub?: string } | null {
    try {
      const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(decodeURIComponent(escape(atob(part))));
    } catch { return null; }
  }

  // ── API calls ──
  login(email: string, password: string): Observable<{ user: CurrentUser; deviceMessage: string | null }> {
    return this.http.post<JwtAuthResponse>(`${this.api}/api/users/login`, { email, password }).pipe(
      tap(res => {
        this.store(KEYS.access, res.accessToken);
        this.store(KEYS.refresh, res.refreshToken);
      }),
      switchMap(() => this.loadMe()),
      switchMap(user => this.registerDevice(user).pipe(map(deviceMessage => ({ user, deviceMessage })))),
      catchError(err => { this.clear(); return throwError(() => err); }),
    );
  }

  register(username: string, email: string, password: string): Observable<string> {
    return this.http.post(`${this.api}/api/users/register`,
      { username, email, password, roles: 'ROLE_USER' }, { responseType: 'text' });
  }

  loadMe(): Observable<CurrentUser> {
    return this.http.get<CurrentUser>(`${this.api}/api/users/me`).pipe(
      tap(u => { this.user.set(u); this.store(KEYS.user, JSON.stringify(u)); }),
    );
  }

  /** Best-effort: resolves with the backend's message and never errors. */
  private registerDevice(u: CurrentUser): Observable<string | null> {
    const params = { email: u.email, deviceId: this.deviceId(), location: this.timezone(), deviceName: this.deviceName() };
    return this.http.post(`${this.api}/api/users/devices/login`, null, { params, responseType: 'text' })
      .pipe(catchError(() => of(null)));
  }

  refresh(): Observable<string> {
    if (this.refreshInFlight$) return this.refreshInFlight$;
    const rt = this.refreshToken();
    if (!rt || this.isExpired(rt)) {
      return throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Session expired' }));
    }
    this.refreshInFlight$ = this.http
      .post<JwtAuthResponse>(`${this.api}/api/users/refresh`, null, { params: { refreshToken: rt } })
      .pipe(
        map(res => { this.store(KEYS.access, res.accessToken); return res.accessToken; }),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay(1),
      );
    return this.refreshInFlight$;
  }

  logout(): void {
    const u = this.user();
    const done = () => { this.clear(); this.router.navigate(['/login']); };
    if (!u) return done();
    this.http.post(`${this.api}/api/users/devices/logout`, null,
      { params: { email: u.email, deviceId: this.deviceId() }, responseType: 'text' })
      .subscribe({ next: done, error: done });
  }

  clear(): void {
    this.user.set(null);
    this.store(KEYS.access, null);
    this.store(KEYS.refresh, null);
    this.store(KEYS.user, null);
  }

  /** Called by the interceptor when refreshing also failed. */
  sessionExpired(): void {
    this.clear();
    this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url, expired: 1 } });
  }

  // ── device info ──
  deviceId(): string {
    let id = this.read<string>(KEYS.device);
    if (!id) {
      id = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      this.store(KEYS.device, id);
    }
    return id;
  }
  private deviceName(): string {
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome'
      : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS'
      : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown OS';
    return `${browser} on ${os}`;
  }
  private timezone(): string {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown'; } catch { return 'Unknown'; }
  }
}
