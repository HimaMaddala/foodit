import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PLACED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERED';

export type PaymentStatus = 'PENDING' | 'PAID' | 'REFUNDED';

export interface OrderItemDto {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface OrderResponse {
  id: string;
  customerId: string;
  restaurantId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryAddress: string;
  totalAmount: number;
  version: number;
  createdAt: string;
  items: OrderItemDto[];
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);

  checkout(deliveryAddress: string): Observable<OrderResponse> {
    return this.http.post<OrderResponse>('/api/orders', { deliveryAddress });
  }

  pay(orderId: string): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`/api/orders/${orderId}/pay`, {});
  }

  listOrders(): Observable<OrderResponse[]> {
    return this.http.get<OrderResponse[]>('/api/orders');
  }

  getOrder(orderId: string): Observable<OrderResponse> {
    return this.http.get<OrderResponse>(`/api/orders/${orderId}`);
  }
}
