import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CartLine } from '../models/cart.models';
import { StoreOrder } from '../models/order.models';
import { CreateOrderResponse, PaymentResponse } from '../models/payment.models';
import { ApiClientService } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class OrderService {
  constructor(
    private readonly http: HttpClient,
    private readonly api: ApiClientService,
  ) {}

  createOrder(address: string, items: CartLine[]): Observable<CreateOrderResponse> {
    return this.http.post<CreateOrderResponse>(
      `${this.api.baseUrl}/orders`,
      {
        shippingAddress: address,
        items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
      },
      { headers: this.api.authHeaders() },
    );
  }

  verifyPayment(payment: PaymentResponse): Observable<StoreOrder> {
    return this.http.post<StoreOrder>(`${this.api.baseUrl}/orders/verify-payment`, {
      razorpayOrderId: payment.razorpay_order_id,
      razorpayPaymentId: payment.razorpay_payment_id,
      razorpaySignature: payment.razorpay_signature,
    }, { headers: this.api.authHeaders() });
  }

  getOrders(): Observable<StoreOrder[]> {
    return this.http.get<StoreOrder[]>(`${this.api.baseUrl}/orders`, { headers: this.api.authHeaders() });
  }
}
