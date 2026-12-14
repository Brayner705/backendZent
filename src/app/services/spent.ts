import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { SpentResponse } from '../interfaces/api';

@Injectable({
  providedIn: 'root',
})
export class SpentService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}spent`;

  add(data: { nameSpent: string; amountSpent: number }) {
    return this.http.post<SpentResponse>(this.url, data);
  }

  getSummary() {
    return this.http.get<SpentResponse>(this.url);
  }
}
