import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { apiErrorMessage } from '../../core/api-error';
import { CartService } from '../../core/cart.service';
import { CartItem, Product } from '../../core/models';

@Component({
  selector: 'app-cart',
  imports: [RouterLink, CurrencyPipe],
  template: `
    <h1>Your bag</h1>
    @if (error()) { <p class="alert error">{{ error() }}</p> }
    @if (loading()) { <p class="muted">Loading…</p> }

    @if (!loading() && cart.items().length === 0) {
      <p class="muted">Your bag is empty. <a routerLink="/shop">Go shopping</a></p>
    }

    @for (item of cart.items(); track item.id) {
      <div class="card line">
        <div>
          <h3><a [routerLink]="['/product', item.productId]">{{ item.product.name }}</a></h3>
          <p class="muted">Size {{ item.product.sizeType }} · {{ item.product.price | currency: 'INR' }} each</p>
          @if (problem(item); as msg) { <small class="err">{{ msg }}</small> }
        </div>
        <div class="qty">
          <button class="btn ghost" (click)="dec(item)" [disabled]="busyId() === item.id || item.quantity <= 1">−</button>
          <span>{{ item.quantity }}</span>
          <button class="btn ghost" (click)="inc(item)" [disabled]="busyId() === item.id">+</button>
        </div>
        <strong>{{ item.quantity * item.product.price | currency: 'INR' }}</strong>
        <button class="btn danger" (click)="remove(item)" [disabled]="busyId() === item.id">Remove</button>
      </div>
    }

    @if (cart.items().length > 0) {
      <p class="total">Total: {{ cart.total() | currency: 'INR' }}</p>
      <p class="muted">Checkout &amp; payment are available in the AngularJS UI (served at <code>/</code> by Spring Boot).</p>
    }
  `,
})
export class CartComponent implements OnInit {
  private api = inject(ApiService);
  cart = inject(CartService);

  loading = signal(true);
  error = signal<string | null>(null);
  busyId = signal<number | null>(null);
  private products = new Map<number, Product>(); // id -> product with sizes/stock

  ngOnInit(): void {
    this.api.allProducts().subscribe(list => list.forEach(p => this.products.set(p.id, p)));
    this.cart.refresh().subscribe({
      next: () => this.loading.set(false),
      error: err => { this.error.set(apiErrorMessage(err)); this.loading.set(false); },
    });
  }

  private stock(item: CartItem): number | null {
    const s = this.products.get(item.productId)?.sizes?.find(x => x.size === item.product.sizeType);
    return s ? s.stockQuantity : null;
  }

  problem(item: CartItem): string | null {
    const stock = this.stock(item);
    if (stock === null) return null;
    if (stock === 0) return `Out of stock in ${item.product.sizeType}.`;
    if (item.quantity > stock) return `Only ${stock} left in ${item.product.sizeType}.`;
    return null;
  }

  // Backend ADDS the sent quantity for the same size, so we send +1 / -1
  inc(item: CartItem): void {
    const stock = this.stock(item);
    if ((stock !== null && item.quantity >= stock) || item.quantity >= 10) {
      this.error.set('No more stock available (max 10 per item).');
      return;
    }
    this.run(item, this.api.updateCartItem(item.productId, item.product.sizeType ?? '', 1));
  }
  dec(item: CartItem): void {
    if (item.quantity <= 1) return;
    this.run(item, this.api.updateCartItem(item.productId, item.product.sizeType ?? '', -1));
  }
  remove(item: CartItem): void {
    this.run(item, this.api.removeCartItem(item.id));
  }

  private run(item: CartItem, call: Observable<unknown>): void {
    this.busyId.set(item.id);
    this.error.set(null);
    call.subscribe({
      next: () => this.cart.refresh().subscribe(() => this.busyId.set(null)),
      error: err => { this.error.set(apiErrorMessage(err)); this.busyId.set(null); },
    });
  }
}
