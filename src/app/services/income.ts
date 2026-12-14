import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { IncomeCreatedResponse, IncomeSummaryResponse } from '../interfaces/api';

@Injectable({
  providedIn: 'root',
})
export class IncomeService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}income`;

  add(data: { nameMovement: string; money: number }) {
    return this.http.put<IncomeCreatedResponse>(this.url, data);
  }

  getSummary() {
    return this.http.get<IncomeSummaryResponse>(this.url);
  }
}
