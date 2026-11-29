import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { Cart, Page, Product, ProductDto } from './models';

export interface ProductFilter {
  name?: string | null;
  category?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  page: number;
  size: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
}

/** One method per backend endpoint, so components never build URLs themselves. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private base = environment.apiBase;

  private uid(): number | undefined { return this.auth.user()?.id; }

  // ── Catalogue ──
  filterProducts(f: ProductFilter): Observable<Page<ProductDto>> {
    let params = new HttpParams()
      .set('page', f.page).set('size', f.size).set('sortBy', f.sortBy).set('sortDir', f.sortDir);
    if (f.name?.trim()) params = params.set('name', f.name.trim());
    if (f.category) params = params.set('category', f.category);
    if (f.minPrice != null) params = params.set('minPrice', f.minPrice);
    if (f.maxPrice != null) params = params.set('maxPrice', f.maxPrice);
    return this.http.get<Page<ProductDto>>(`${this.base}/api/user/filter`, { params });
  }

  /** Full entities (with sizes + stock). The backend answers 404 for an empty list, so map that to []. */
  allProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.base}/api/user/getAllProducts`).pipe(
      catchError(err => (err.status === 404 ? of([]) : throwError(() => err))),
    );
  }

  // ── Cart ──
  cart(): Observable<Cart> {
    return this.http.get<Cart>(`${this.base}/api/user/myCartItems`);
  }

  addToCart(productId: number, size: string, quantity: number): Observable<string> {
    return this.http.post(`${this.base}/api/user/addcartItems`,
      { user: { id: this.uid() }, product: { id: productId }, productSize: { size }, quantity },
      { responseType: 'text' });
  }

  /** Backend semantics: same size => quantity is ADDED (send +1 / -1); new size => size & quantity replaced. */
  updateCartItem(productId: number, size: string, quantity: number): Observable<Cart> {
    return this.http.put<Cart>(`${this.base}/api/user/updateCartItemsById`,
      { user: { id: this.uid() }, product: { id: productId }, productSize: { size }, quantity });
  }

  removeCartItem(cartItemId: number): Observable<string> {
    return this.http.delete(`${this.base}/api/user/deleteCartItemById/${cartItemId}`,
      { body: { user: { id: this.uid() } }, responseType: 'text' });
  }

  // ── Admin ──
  adminProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.base}/api/admin/getAllProducts`).pipe(
      catchError(err => (err.status === 404 ? of([]) : throwError(() => err))),
    );
  }
}
