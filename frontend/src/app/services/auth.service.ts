import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthResponse, StoreUser } from '../models/user.models';
import { ApiClientService, SESSION_TOKEN_KEY } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly userKey = 'atelier-store-user';

  constructor(
    private readonly http: HttpClient,
    private readonly api: ApiClientService,
  ) {}

  get savedUser(): StoreUser | null {
    const saved = sessionStorage.getItem(this.userKey);
    if (!saved) return null;
    const user = JSON.parse(saved) as Partial<StoreUser>;
    if (!user.name || !user.email) return null;
    return { name: user.name, email: user.email, role: user.role ?? 'customer' };
  }

  register(name: string, email: string, password: string, role: 'customer' | 'seller'): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.api.baseUrl}/auth/register`, { name, email, password, role });
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.api.baseUrl}/auth/login`, { email, password });
  }

  saveSession(response: AuthResponse): void {
    sessionStorage.setItem(SESSION_TOKEN_KEY, response.token);
    sessionStorage.setItem(this.userKey, JSON.stringify({
      name: response.name,
      email: response.email,
      role: response.role,
    }));
  }

  clearSession(): void {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(this.userKey);
  }
}
