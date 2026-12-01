import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RestaurantDto {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  imageUrl: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface MenuItemDto {
  id: string;
  restaurantId: string;
  name: string;
  category: string;
  price: number;
  available: boolean;
}

export interface MenuCategoryDto {
  category: string;
  items: MenuItemDto[];
}

export interface RestaurantMenuResponse {
  restaurant: RestaurantDto;
  categories: MenuCategoryDto[];
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);

  listRestaurants(search: string, cuisine: string, page = 0, size = 12): Observable<PageResponse<RestaurantDto>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (search.trim()) {
      params = params.set('search', search.trim());
    }
    if (cuisine && cuisine !== 'All') {
      params = params.set('cuisine', cuisine);
    }
    return this.http.get<PageResponse<RestaurantDto>>('/api/restaurants', { params });
  }

  getRestaurantMenu(restaurantId: string): Observable<RestaurantMenuResponse> {
    return this.http.get<RestaurantMenuResponse>(`/api/restaurants/${restaurantId}/menu`);
  }
}
