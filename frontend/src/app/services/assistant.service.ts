import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AssistantAnswer, AssistantChatMessage } from '../models/assistant.models';
import { ApiClientService } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class AssistantService {
  constructor(
    private readonly http: HttpClient,
    private readonly api: ApiClientService,
  ) {}

  ask(question: string, history: AssistantChatMessage[] = []): Observable<AssistantAnswer> {
    return this.http.post<AssistantAnswer>(
      `${this.api.baseUrl}/assistant/ask`,
      { question, history },
      { headers: this.api.authHeaders() },
    );
  }
}
