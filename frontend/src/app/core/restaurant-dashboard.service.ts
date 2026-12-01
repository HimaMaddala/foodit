import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MenuItemDto } from './catalog.service';
import { OrderStatus } from './order.service';

export interface RestaurantOrderItemDto {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface RestaurantOrderDto {
  orderId: string;
  restaurantId: string;
  status: OrderStatus;
  version: number;
  totalAmount: number;
  items: RestaurantOrderItemDto[];
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class RestaurantDashboardService {
  private readonly http = inject(HttpClient);

  listOrders(): Observable<RestaurantOrderDto[]> {
    return this.http.get<RestaurantOrderDto[]>('/api/restaurant/orders');
  }

  updateOrderStatus(orderId: string, status: OrderStatus): Observable<unknown> {
    return this.http.patch(`/api/restaurant/orders/${orderId}/status`, { status });
  }

  listMenuItems(): Observable<MenuItemDto[]> {
    return this.http.get<MenuItemDto[]>('/api/restaurant/menu-items');
  }

  toggleMenuItem(id: string, available: boolean): Observable<MenuItemDto> {
    return this.http.patch<MenuItemDto>(`/api/restaurant/menu-items/${id}`, { available });
  }
}
