import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Product } from '../models/product.models';
import { ApiClientService } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor(
    private readonly http: HttpClient,
    private readonly api: ApiClientService,
  ) {}

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.api.baseUrl}/products`);
  }
}
