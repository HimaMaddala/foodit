import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/auth.guard';
import { LoginComponent } from './pages/login.component';
import { RegisterComponent } from './pages/register.component';
import { CustomerHomeComponent } from './customer/customer-home.component';
import { RestaurantMenuComponent } from './customer/restaurant-menu.component';
import { CheckoutComponent } from './customer/checkout.component';
import { OrderHistoryComponent } from './customer/order-history.component';
import { OrderDetailComponent } from './customer/order-detail.component';
import { RestaurantDashboardComponent } from './restaurant/restaurant-dashboard.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
  { path: '', component: CustomerHomeComponent, canActivate: [roleGuard('CUSTOMER')], pathMatch: 'full' },
  { path: 'restaurants/:id', component: RestaurantMenuComponent, canActivate: [roleGuard('CUSTOMER')] },
  { path: 'checkout', component: CheckoutComponent, canActivate: [roleGuard('CUSTOMER')] },
  { path: 'orders', component: OrderHistoryComponent, canActivate: [roleGuard('CUSTOMER')] },
  { path: 'orders/:id', component: OrderDetailComponent, canActivate: [roleGuard('CUSTOMER')] },
  { path: 'restaurant', component: RestaurantDashboardComponent, canActivate: [roleGuard('RESTAURANT_OWNER')] },
  { path: '**', redirectTo: '' }
];
