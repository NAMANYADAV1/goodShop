import { Injectable } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';

export const SESSION_TOKEN_KEY = 'atelier-store-token';

@Injectable({ providedIn: 'root' })
export class ApiClientService {
  readonly baseUrl = 'http://localhost:5054/api';

  authHeaders(): HttpHeaders {
    const token = sessionStorage.getItem(SESSION_TOKEN_KEY);
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
