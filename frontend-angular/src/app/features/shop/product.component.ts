import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { ApiService } from '../../core/api.service';
import { apiErrorMessage } from '../../core/api-error';
import { CartService } from '../../core/cart.service';
import { Product } from '../../core/models';

/**
 * Product page. The route param :id arrives as a signal input
 * (enabled by withComponentInputBinding() in app.config.ts).
 * Sizes + stock come from getAllProducts (the /filter DTO has no sizes).
 */
@Component({
  selector: 'app-product',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe],
  template: `
    <a routerLink="/shop">‹ Back to shop</a>
    @if (loading()) { <p class="muted">Loading…</p> }
    @if (error()) { <p class="alert error">{{ error() }}</p> }

    @if (product(); as p) {
      <section class="card">
        <h1>{{ p.name }}</h1>
        <p class="muted">{{ p.category }}</p>
        <p>{{ p.description }}</p>
        <p class="price">{{ p.price | currency: 'INR' }}</p>

        <form [formGroup]="form" (ngSubmit)="add()" novalidate>
          <div class="sizes">
            @for (s of sizes(); track s.size) {
              <button type="button" class="chip"
                      [class.active]="form.controls.size.value === s.size"
                      [disabled]="s.stockQuantity <= 0"
                      (click)="pickSize(s.size, s.stockQuantity)">
                {{ s.size }} <small>({{ s.stockQuantity > 0 ? s.stockQuantity + ' left' : 'sold out' }})</small>
              </button>
            }
          </div>
          @if (submitted && form.controls.size.invalid) { <small class="err">Pick a size.</small> }

          <label>Quantity
            <input type="number" formControlName="quantity" min="1" [max]="maxQty()" />
          </label>
          @if (form.controls.quantity.invalid) {
            <small class="err">Enter a whole number from 1 to {{ maxQty() }}.</small>
          }

          <button class="btn" type="submit" [disabled]="busy()">{{ busy() ? 'Adding…' : 'Add to bag' }}</button>
        </form>
        @if (message()) { <p class="alert info">{{ message() }}</p> }
      </section>
    }
  `,
})
export class ProductComponent implements OnInit {
  id = input.required<string>(); // bound from the route param

  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private cart = inject(CartService);

  product = signal<Product | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  message = signal<string | null>(null);
  busy = signal(false);
  maxQty = signal(10);
  submitted = false;

  /** sizes in S, M, L… order */
  sizes = computed(() => [...(this.product()?.sizes ?? [])]
    .sort((a, b) => environment.sizes.indexOf(a.size) - environment.sizes.indexOf(b.size)));

  form = this.fb.nonNullable.group({
    size: ['', Validators.required],
    quantity: [1, [Validators.required, Validators.min(1), Validators.max(10), Validators.pattern(/^\d+$/)]],
  });

  ngOnInit(): void {
    this.api.allProducts().subscribe({
      next: list => {
        const p = list.find(x => x.id === Number(this.id())) ?? null;
        this.product.set(p);
        if (!p) this.error.set('Product not found.');
        this.loading.set(false);
      },
      error: err => { this.error.set(apiErrorMessage(err)); this.loading.set(false); },
    });
  }

  pickSize(size: string, stock: number): void {
    if (stock <= 0) return;
    this.form.controls.size.setValue(size);
    // quantity can't exceed the stock of the chosen size (or 10)
    const max = Math.min(stock, 10);
    this.maxQty.set(max);
    const qty = this.form.controls.quantity;
    qty.setValidators([Validators.required, Validators.min(1), Validators.max(max), Validators.pattern(/^\d+$/)]);
    if (qty.value > max) qty.setValue(max);
    qty.updateValueAndValidity();
  }

  add(): void {
    this.submitted = true;
    this.message.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }

    this.busy.set(true);
    const { size, quantity } = this.form.getRawValue();
    this.api.addToCart(Number(this.id()), size, quantity).subscribe({
      next: msg => {
        this.message.set(msg || 'Added to your bag.');
        this.cart.refresh().subscribe(); // keep the navbar badge in sync
        this.busy.set(false);
      },
      error: err => { this.message.set(apiErrorMessage(err, 'Could not add to bag.')); this.busy.set(false); },
    });
  }
}
