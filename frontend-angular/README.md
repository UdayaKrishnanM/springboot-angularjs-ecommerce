# Threadline — Angular frontend

Modern Angular (standalone components, signals, reactive forms, functional interceptor and guards)
for the Spring Boot e-commerce API in this repository. The original AngularJS 1.8 UI in
`src/main/resources/static/` is unchanged and still has the full feature set (checkout, orders,
reviews, account/devices, full admin). This app is a focused rebuild of the core flows.

## What is covered

| Screen | Route | Guard | Angular concepts |
|---|---|---|---|
| Sign in | `/login` | `guestGuard` | reactive form, custom validator, server-side field errors, safe `returnUrl` |
| Register | `/register` | `guestGuard` | reactive form, cross-field validator (password match), 409 → field error |
| Shop | `/shop` | `roleGuard('ROLE_USER')` | `/filter` with search/category/price/sort/paging, debounced `valueChanges` |
| Product | `/product/:id` | `roleGuard('ROLE_USER')` | route param as `input()`, size/stock aware quantity validator |
| Bag | `/cart` | `roleGuard('ROLE_USER')` | signals, `CartService`, navbar badge |
| Admin | `/admin` | `roleGuard('ROLE_ADMIN')` | role-protected, lazy-loaded route |

## Structure

```
src/app/
├── core/
│   ├── auth.service.ts        # tokens, current user, device registration, single-flight refresh
│   ├── auth.interceptor.ts    # attach Bearer token, proactive refresh, refresh-and-retry on 401
│   ├── auth.guard.ts          # authGuard, guestGuard, roleGuard(role)
│   ├── api.service.ts         # one method per backend endpoint
│   ├── cart.service.ts        # cart state as signals
│   ├── validators.ts          # strictEmail, strongPassword, matchFields, minNotGreaterThanMax
│   ├── api-error.ts           # any backend error shape -> readable message
│   └── models.ts
├── features/ auth | shop | cart | admin   # lazy-loaded standalone components
├── app.config.ts              # provideRouter + provideHttpClient(withInterceptors)
└── app.routes.ts
```

## Run it

Backend first (from the repo root): `docker-compose up --build` (API on http://localhost:8080).

```
cd frontend-angular
npm install
npm start          # http://localhost:4200  (CORS for localhost:* is already enabled in SecurityConfig)
npm test           # unit tests: interceptor + guards (vitest)
npm run build      # production build in dist/
```

The API URL is in `src/environments/environment.ts`.

## Auth flow (same as the AngularJS UI)

1. `POST /api/users/login` → access token (15 min) + refresh token (7 days) stored in `localStorage`.
2. `GET /api/users/me` → id, email, roles. `POST /api/users/devices/login` registers this browser (max 2 devices).
3. The interceptor adds `Authorization: Bearer …`, refreshes ~30 s before expiry, and on a `401` refreshes
   once and retries. If refresh fails the user is sent to `/login?returnUrl=…`.
4. Guards are UI convenience only; the backend (`SecurityConfig`) enforces roles.

## Not in this app (use the AngularJS UI)

Checkout/payment, orders, reviews, account & devices page, forgot-password, admin create/edit/delete.
