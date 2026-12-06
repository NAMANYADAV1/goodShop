import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { FulfillmentStatus, SellerOrder, SellerOrderItem } from '../models/order.models';
import { CreateProductRequest, Product, UpdateProductRequest } from '../models/product.models';
import { ApiClientService } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class SellerService {
  constructor(
    private readonly http: HttpClient,
    private readonly api: ApiClientService,
  ) {}

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.api.baseUrl}/seller/products`, { headers: this.api.authHeaders() });
  }

  createProduct(product: CreateProductRequest): Observable<Product> {
    return this.http.post<Product>(`${this.api.baseUrl}/seller/products`, product, { headers: this.api.authHeaders() });
  }

  updateProduct(id: number, product: UpdateProductRequest): Observable<Product> {
    return this.http.put<Product>(`${this.api.baseUrl}/seller/products/${id}`, product, { headers: this.api.authHeaders() });
  }

  removeProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api.baseUrl}/seller/products/${id}`, { headers: this.api.authHeaders() });
  }

  getOrders(): Observable<SellerOrder[]> {
    return this.http.get<SellerOrder[]>(`${this.api.baseUrl}/seller/orders`, { headers: this.api.authHeaders() });
  }

  updateOrderItemStatus(orderId: number, itemId: number, status: FulfillmentStatus): Observable<SellerOrderItem> {
    return this.http.patch<SellerOrderItem>(
      `${this.api.baseUrl}/seller/orders/${orderId}/items/${itemId}/status`,
      { status },
      { headers: this.api.authHeaders() },
    );
  }
}
