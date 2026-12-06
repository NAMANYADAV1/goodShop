import { Product } from './product.models';

export interface CartLine {
  product: Product;
  quantity: number;
}
