import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AdminSeller, CreateSellerRequest } from '../models/user.models';
import { Product } from '../models/product.models';
import { ApiClientService } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class AdminService {
  constructor(
    private readonly http: HttpClient,
    private readonly api: ApiClientService,
  ) {}

  getSellers(): Observable<AdminSeller[]> {
    return this.http.get<AdminSeller[]>(`${this.api.baseUrl}/admin/sellers`, { headers: this.api.authHeaders() });
  }

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.api.baseUrl}/admin/products`, { headers: this.api.authHeaders() });
  }

  removeProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api.baseUrl}/admin/products/${id}`, { headers: this.api.authHeaders() });
  }

  createSeller(seller: CreateSellerRequest): Observable<AdminSeller> {
    return this.http.post<AdminSeller>(`${this.api.baseUrl}/admin/sellers`, seller, { headers: this.api.authHeaders() });
  }

  deactivateSeller(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api.baseUrl}/admin/sellers/${id}`, { headers: this.api.authHeaders() });
  }

  reactivateSeller(id: number): Observable<void> {
    return this.http.post<void>(`${this.api.baseUrl}/admin/sellers/${id}/reactivate`, {}, { headers: this.api.authHeaders() });
  }
}
