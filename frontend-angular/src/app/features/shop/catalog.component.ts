import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { apiErrorMessage } from '../../core/api-error';
import { Page, ProductDto } from '../../core/models';
import { minNotGreaterThanMax } from '../../core/validators';

const SORTS = [
  { label: 'Name, A–Z', sortBy: 'name', sortDir: 'asc' },
  { label: 'Name, Z–A', sortBy: 'name', sortDir: 'desc' },
  { label: 'Price, low to high', sortBy: 'price', sortDir: 'asc' },
  { label: 'Price, high to low', sortBy: 'price', sortDir: 'desc' },
] as const;

/** Catalogue: server-side filtering, sorting and paging via GET /api/user/filter */
@Component({
  selector: 'app-catalog',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe],
  template: `
    <h1>Shop</h1>

    <form class="filters card" [formGroup]="form" (ngSubmit)="apply()">
      <label>Search <input type="text" formControlName="name" maxlength="60" placeholder="Name…" /></label>
      <label>Category
        <select formControlName="category">
          <option value="">All</option>
          @for (c of categories(); track c) { <option [value]="c">{{ c }}</option> }
        </select>
      </label>
      <label>Min ₹ <input type="number" formControlName="minPrice" min="0" /></label>
      <label>Max ₹ <input type="number" formControlName="maxPrice" min="0" /></label>
      <label>Sort
        <select formControlName="sortIndex">
          @for (s of sorts; track $index) { <option [value]="$index">{{ s.label }}</option> }
        </select>
      </label>
      <div class="row">
        <button class="btn" type="submit" [disabled]="form.invalid">Apply</button>
        <button class="btn ghost" type="button" (click)="clear()">Clear</button>
      </div>
      @if (form.errors?.['priceRange']) { <small class="err">Min price cannot be greater than max price.</small> }
    </form>

    @if (error()) { <p class="alert error">{{ error() }}</p> }
    @if (loading()) { <p class="muted">Loading…</p> }

    @if (result(); as r) {
      @if (r.content.length === 0 && !loading()) {
        <p class="muted">No products match your filters.</p>
      }
      <div class="grid">
        @for (p of r.content; track p.id) {
          <a class="card product" [routerLink]="['/product', p.id]">
            <h3>{{ p.name }}</h3>
            <p class="muted">{{ p.category }}</p>
            <p class="price">{{ p.price | currency: 'INR' }}</p>
          </a>
        }
      </div>

      @if (r.totalPages > 1) {
        <nav class="pager">
          <button class="btn ghost" (click)="go(page() - 1)" [disabled]="page() === 0">‹ Prev</button>
          <span>Page {{ page() + 1 }} of {{ r.totalPages }} ({{ r.totalElements }} items)</span>
          <button class="btn ghost" (click)="go(page() + 1)" [disabled]="page() + 1 >= r.totalPages">Next ›</button>
        </nav>
      }
    }
  `,
})
export class CatalogComponent implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);

  sorts = SORTS;
  categories = signal<string[]>([]);
  result = signal<Page<ProductDto> | null>(null);
  loading = signal(false);
  error = signal<string | null>(null);
  page = signal(0);

  form = this.fb.group(
    {
      name: [''],
      category: [''],
      minPrice: [null as number | null],
      maxPrice: [null as number | null],
      sortIndex: [0],
    },
    { validators: minNotGreaterThanMax },
  );

  constructor() {
    // live search: wait 400ms after the user stops typing, then reload from page 0
    this.form.controls.name.valueChanges
      .pipe(debounceTime(400), takeUntilDestroyed())
      .subscribe(() => this.apply());
  }

  ngOnInit(): void {
    // there is no categories endpoint, so derive them from the full product list
    this.api.allProducts().subscribe(list =>
      this.categories.set([...new Set(list.map(p => p.category).filter(Boolean))].sort()));
    this.load();
  }

  apply(): void {
    if (this.form.invalid) return;
    this.page.set(0);
    this.load();
  }

  clear(): void {
    this.form.reset({ name: '', category: '', minPrice: null, maxPrice: null, sortIndex: 0 });
    this.apply();
  }

  go(p: number): void {
    const total = this.result()?.totalPages ?? 0;
    if (p < 0 || p >= total) return;
    this.page.set(p);
    this.load();
  }

  private load(): void {
    const v = this.form.getRawValue();
    const sort = SORTS[Number(v.sortIndex)] ?? SORTS[0];
    this.loading.set(true);
    this.error.set(null);
    this.api.filterProducts({
      name: v.name, category: v.category, minPrice: v.minPrice, maxPrice: v.maxPrice,
      page: this.page(), size: 12, sortBy: sort.sortBy, sortDir: sort.sortDir,
    }).subscribe({
      next: r => { this.result.set(r); this.loading.set(false); },
      error: err => { this.error.set(apiErrorMessage(err, "Couldn't load products.")); this.loading.set(false); },
    });
  }
}
