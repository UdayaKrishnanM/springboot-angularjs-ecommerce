import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { CartService } from './core/cart.service';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  auth = inject(AuthService);
  cart = inject(CartService);

  constructor() {
    // restore the bag badge after a page reload
    if (this.auth.isLoggedIn() && this.auth.isCustomer()) this.cart.refresh().subscribe({ error: () => {} });
  }

  logout(): void {
    this.cart.clear();
    this.auth.logout();
  }
}
