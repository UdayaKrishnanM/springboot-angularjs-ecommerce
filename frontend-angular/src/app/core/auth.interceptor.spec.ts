import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

/** Builds a fake JWT whose exp is `secondsFromNow` in the future. */
function jwt(secondsFromNow: number): string {
  const payload = btoa(JSON.stringify({ sub: 'a@b.co', exp: Math.floor(Date.now() / 1000) + secondsFromNow }));
  return `h.${payload}.s`;
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  it('attaches the Bearer token to API calls', () => {
    localStorage.setItem('tl.accessToken', jwt(600));
    http.get('http://x/api/user/filter').subscribe();
    const req = ctrl.expectOne('http://x/api/user/filter');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${localStorage.getItem('tl.accessToken')}`);
    req.flush({});
  });

  it('does NOT attach a token to login/register/refresh', () => {
    localStorage.setItem('tl.accessToken', jwt(600));
    http.post('http://x/api/users/login', {}).subscribe();
    const req = ctrl.expectOne('http://x/api/users/login');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('on 401 refreshes once and retries with the new token', () => {
    localStorage.setItem('tl.accessToken', jwt(600));
    localStorage.setItem('tl.refreshToken', jwt(3600));
    const next = jwt(900);
    let result: unknown;
    http.get('http://x/api/user/myCartItems').subscribe(r => (result = r));

    ctrl.expectOne('http://x/api/user/myCartItems').flush('expired', { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne(r => r.url.includes('/api/users/refresh')).flush({ accessToken: next, refreshToken: 'r', tokenType: 'Bearer' });

    const retry = ctrl.expectOne('http://x/api/user/myCartItems');
    expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${next}`);
    retry.flush({ ok: true });
    expect(result).toEqual({ ok: true });
  });

  it('does not retry forever: a second 401 after refresh is returned as an error', () => {
    localStorage.setItem('tl.accessToken', jwt(600));
    localStorage.setItem('tl.refreshToken', jwt(3600));
    let status = 0;
    http.get('http://x/api/user/myCartItems').subscribe({ error: e => (status = e.status) });

    ctrl.expectOne('http://x/api/user/myCartItems').flush('', { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne(r => r.url.includes('/api/users/refresh')).flush({ accessToken: jwt(900), refreshToken: 'r', tokenType: 'Bearer' });
    ctrl.expectOne('http://x/api/user/myCartItems').flush('', { status: 401, statusText: 'Unauthorized' });

    ctrl.expectNone(r => r.url.includes('/api/users/refresh'));
    expect(status).toBe(401);
  });

  it('signs the user out when the refresh token is gone', () => {
    localStorage.setItem('tl.accessToken', jwt(600));
    const spy = vi.spyOn(auth, 'sessionExpired').mockImplementation(() => {});
    let status = 0;
    http.get('http://x/api/user/myCartItems').subscribe({ error: e => (status = e.status) });
    ctrl.expectOne('http://x/api/user/myCartItems').flush('', { status: 401, statusText: 'Unauthorized' });
    expect(spy).toHaveBeenCalledOnce();
    expect(status).toBe(401);
  });

  it('refreshes proactively when the access token is about to expire', () => {
    localStorage.setItem('tl.accessToken', jwt(5)); // inside the 30s skew
    localStorage.setItem('tl.refreshToken', jwt(3600));
    const fresh = jwt(900);
    http.get('http://x/api/user/filter').subscribe();

    ctrl.expectOne(r => r.url.includes('/api/users/refresh')).flush({ accessToken: fresh, refreshToken: 'r', tokenType: 'Bearer' });
    const req = ctrl.expectOne('http://x/api/user/filter');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${fresh}`);
    req.flush({});
  });

  it('concurrent expiring requests share ONE refresh call (single-flight)', () => {
    localStorage.setItem('tl.accessToken', jwt(5));
    localStorage.setItem('tl.refreshToken', jwt(3600));
    http.get('http://x/api/user/a').subscribe();
    http.get('http://x/api/user/b').subscribe();

    const refreshes = ctrl.match(r => r.url.includes('/api/users/refresh'));
    expect(refreshes.length).toBe(1);
    refreshes[0].flush({ accessToken: jwt(900), refreshToken: 'r', tokenType: 'Bearer' });
    ctrl.expectOne('http://x/api/user/a').flush({});
    ctrl.expectOne('http://x/api/user/b').flush({});
  });
});
