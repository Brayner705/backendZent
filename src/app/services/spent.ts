import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { MovementSummaryResponse } from '../interfaces/api';
import type { CurrencyCode } from '../interfaces/currency';

@Injectable({
  providedIn: 'root',
})
export class SpentService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}spent`;

  add(data: { nameSpent: string; amountSpent: number; currency: CurrencyCode }) {
    return this.http.post<MovementSummaryResponse>(this.url, data);
  }

  getSummary() {
    return this.http.get<MovementSummaryResponse>(this.url);
  }
}
