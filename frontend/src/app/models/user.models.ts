export interface StoreUser {
  name: string;
  email: string;
  role: 'customer' | 'seller' | 'admin';
}

export interface AuthResponse extends StoreUser {
  token: string;
}

export interface AdminSeller {
  id: number;
  name: string;
  email: string;
  isActive: boolean;
}

export interface CreateSellerRequest {
  name: string;
  email: string;
  password: string;
}
