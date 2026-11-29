import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';
import { Cart } from './models';

/** Holds the current cart in a signal so the navbar badge and the cart page stay in sync. */
@Injectable({ providedIn: 'root' })
export class CartService {
  private api = inject(ApiService);

  readonly cart = signal<Cart | null>(null);
  readonly items = computed(() => this.cart()?.cartItems ?? []);
  readonly count = computed(() => this.items().reduce((n, i) => n + i.quantity, 0));
  readonly total = computed(() => this.items().reduce((s, i) => s + i.quantity * i.product.price, 0));

  refresh(): Observable<Cart> {
    return this.api.cart().pipe(tap(c => this.cart.set(c)));
  }
  clear(): void { this.cart.set(null); }
}
