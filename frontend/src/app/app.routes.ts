import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/auth.guard';
import { LoginComponent } from './pages/login.component';
import { RegisterComponent } from './pages/register.component';
import { CustomerHomeComponent } from './customer/customer-home.component';
import { RestaurantMenuComponent } from './customer/restaurant-menu.component';
import { RestaurantDashboardComponent } from './restaurant/restaurant-dashboard.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
  { path: '', component: CustomerHomeComponent, canActivate: [roleGuard('CUSTOMER')], pathMatch: 'full' },
  { path: 'restaurants/:id', component: RestaurantMenuComponent, canActivate: [roleGuard('CUSTOMER')] },
  { path: 'restaurant', component: RestaurantDashboardComponent, canActivate: [roleGuard('RESTAURANT_OWNER')] },
  { path: '**', redirectTo: '' }
];
