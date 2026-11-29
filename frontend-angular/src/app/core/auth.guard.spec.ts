import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { beforeEach, describe, expect, it } from 'vitest';
import { authGuard, guestGuard, roleGuard } from './auth.guard';
import { AuthService } from './auth.service';

function jwt(): string {
  return `h.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 }))}.s`;
}
const run = (guard: any, url = '/cart') =>
  TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));

describe('route guards', () => {
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
    router = TestBed.inject(Router);
  });

  function loginAs(roles: string) {
    localStorage.setItem('tl.accessToken', jwt());
    TestBed.inject(AuthService).user.set({ id: 1, username: 'u', email: 'u@x.co', roles });
  }

  it('authGuard sends anonymous users to /login with returnUrl', () => {
    const r = run(authGuard) as UrlTree;
    expect(router.serializeUrl(r)).toBe('/login?returnUrl=%2Fcart');
  });

  it('authGuard lets logged-in users through', () => {
    loginAs('ROLE_USER');
    expect(run(authGuard)).toBe(true);
  });

  it('guestGuard bounces logged-in users to their home screen', () => {
    loginAs('ROLE_ADMIN');
    expect(router.serializeUrl(run(guestGuard) as UrlTree)).toBe('/admin');
  });

  it('roleGuard blocks a customer from the admin area', () => {
    loginAs('ROLE_USER');
    expect(router.serializeUrl(run(roleGuard('ROLE_ADMIN'), '/admin') as UrlTree)).toBe('/shop');
  });

  it('roleGuard allows an admin into the admin area', () => {
    loginAs('ROLE_ADMIN');
    expect(run(roleGuard('ROLE_ADMIN'), '/admin')).toBe(true);
  });
});
