import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { HistoryPageResponse } from '../interfaces/api';
import type { CurrencyCode } from '../interfaces/currency';

export interface HistoryFilters {
  page?: number;
  limit?: number;
  type?: string;
  from?: string;
  to?: string;
  search?: string;
  currency?: CurrencyCode | '';
}

@Injectable({
  providedIn: 'root',
})
export class HistoryService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}history`;

  getPage(filters: HistoryFilters) {
    return this.http.get<HistoryPageResponse>(this.url, {
      params: this.toParams(filters),
    });
  }

  exportCsv(filters: HistoryFilters) {
    return this.http.get(`${this.url}/export`, {
      params: this.toParams(filters),
      responseType: 'blob',
    });
  }

  private toParams(filters: HistoryFilters): HttpParams {
    let params = new HttpParams();

    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return params;
  }
}
