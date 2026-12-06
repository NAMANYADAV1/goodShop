import { Injectable } from '@angular/core';
import { CartLine } from '../models/cart.models';

@Injectable({ providedIn: 'root' })
export class CartService {
  items: CartLine[] = [];
  shippingAddress = '';
}
