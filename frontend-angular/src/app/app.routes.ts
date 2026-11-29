import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth.guard';

/**
 * Lazy-loaded standalone components: each screen is its own JS chunk, downloaded only when visited.
 * Guards: guestGuard (logged-out only), authGuard (any logged-in user), roleGuard (ROLE_USER / ROLE_ADMIN).
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'shop' },

  { path: 'login', canActivate: [guestGuard], title: 'Sign in',
    loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) },
  { path: 'register', canActivate: [guestGuard], title: 'Create account',
    loadComponent: () => import('./features/auth/register.component').then(m => m.RegisterComponent) },

  { path: 'shop', canActivate: [roleGuard('ROLE_USER')], title: 'Shop',
    loadComponent: () => import('./features/shop/catalog.component').then(m => m.CatalogComponent) },
  { path: 'product/:id', canActivate: [roleGuard('ROLE_USER')], title: 'Product',
    loadComponent: () => import('./features/shop/product.component').then(m => m.ProductComponent) },
  { path: 'cart', canActivate: [roleGuard('ROLE_USER')], title: 'Your bag',
    loadComponent: () => import('./features/cart/cart.component').then(m => m.CartComponent) },

  { path: 'admin', canActivate: [roleGuard('ROLE_ADMIN')], title: 'Admin',
    loadComponent: () => import('./features/admin/admin-products.component').then(m => m.AdminProductsComponent) },

  { path: '**', redirectTo: 'shop' },
];
