import { Component, effect, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { CartService } from './core/cart.service';
import { CartDrawerComponent } from './customer/cart-drawer.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, CartDrawerComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);

  constructor() {
    effect(() => {
      if (this.auth.role() === 'CUSTOMER') {
        this.cart.loadCart();
      } else {
        this.cart.clearLocal();
      }
    });
  }
}
