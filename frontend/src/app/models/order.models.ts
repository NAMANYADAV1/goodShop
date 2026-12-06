export type FulfillmentStatus = 'Order received' | 'Confirmed' | 'Packed' | 'Out for delivery' | 'Delivered';

export interface SellerOrderItem {
  id: number;
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
  fulfillmentStatus: FulfillmentStatus;
}

export interface SellerOrder {
  id: number;
  createdAt: string;
  shippingAddress: string;
  items: SellerOrderItem[];
}

export interface StoreOrder {
  id: number;
  total: number;
  status: string;
  fulfillmentStatus: FulfillmentStatus;
  shippingAddress: string;
  createdAt: string;
  items: {
    productId: number;
    productName: string;
    unitPrice: number;
    quantity: number;
    fulfillmentStatus: FulfillmentStatus;
  }[];
}
