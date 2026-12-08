import { Injectable } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { environment } from '../../environments/environment';

export const SESSION_TOKEN_KEY = 'atelier-store-token';

@Injectable({ providedIn: 'root' })
export class ApiClientService {
  readonly baseUrl = environment.apiBaseUrl;

  authHeaders(): HttpHeaders {
    const token = sessionStorage.getItem(SESSION_TOKEN_KEY);

    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }
}