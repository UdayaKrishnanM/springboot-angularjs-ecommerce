import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { apiErrorMessage } from '../../core/api-error';
import { Product } from '../../core/models';

/** Admin-only screen (protected by roleGuard('ROLE_ADMIN') and by the backend's hasRole("ADMIN")). */
@Component({
  selector: 'app-admin-products',
  imports: [CurrencyPipe],
  template: `
    <h1>Admin · Products</h1>
    @if (error()) { <p class="alert error">{{ error() }}</p> }
    @if (products().length === 0 && !error()) { <p class="muted">No products yet.</p> }
    @if (products().length > 0) {
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Name</th><th>Category</th><th>Price</th><th>Stock by size</th></tr></thead>
          <tbody>
            @for (p of products(); track p.id) {
              <tr>
                <td>{{ p.id }}</td>
                <td>{{ p.name }}</td>
                <td>{{ p.category }}</td>
                <td>{{ p.price | currency: 'INR' }}</td>
                <td>
                  @for (s of p.sizes ?? []; track s.size) { <span class="chip small">{{ s.size }}: {{ s.stockQuantity }}</span> }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
    <p class="muted">Create/edit/delete, orders and reviews are available in the AngularJS admin UI.</p>
  `,
})
export class AdminProductsComponent implements OnInit {
  private api = inject(ApiService);
  products = signal<Product[]>([]);
  error = signal<string | null>(null);

  ngOnInit(): void {
    this.api.adminProducts().subscribe({
      next: list => this.products.set(list),
      error: err => this.error.set(apiErrorMessage(err)),
    });
  }
}
