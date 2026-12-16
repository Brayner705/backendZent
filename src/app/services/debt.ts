import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { DebtUpdateResponse, DebtsResponse } from '../interfaces/api';
import type { DebtEditInterface, DebtUpdateInterface, DebtsInterface } from '../interfaces/debts';

@Injectable({
  providedIn: 'root',
})
export class DebtService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}debts`;

  getAll() {
    return this.http.get<DebtsResponse>(this.url);
  }

  add(data: DebtsInterface) {
    return this.http.post<DebtsResponse>(this.url, data);
  }

  update(data: DebtUpdateInterface) {
    return this.http.put<DebtUpdateResponse>(this.url, data);
  }

  edit(id: string, data: DebtEditInterface) {
    return this.http.put<DebtsResponse>(`${this.url}/${id}`, data);
  }

  remove(id: string) {
    return this.http.delete<DebtsResponse>(`${this.url}/${id}`);
  }
}
