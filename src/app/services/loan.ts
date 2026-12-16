import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { LoanByTypeResponse, LoanPaymentResponse, LoansResponse } from '../interfaces/api';
import type { LoanCreate, LoanEdit, LoanPayment } from '../interfaces/loan';

@Injectable({
  providedIn: 'root',
})
export class LoanService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}loand`;

  getAll() {
    return this.http.get<LoansResponse>(this.url);
  }

  getByType(type: string) {
    return this.http.get<LoanByTypeResponse>(`${this.url}/type/${encodeURIComponent(type)}`);
  }

  create(data: LoanCreate) {
    return this.http.post<LoansResponse>(this.url, data);
  }

  pay(data: LoanPayment) {
    return this.http.put<LoanPaymentResponse>(`${this.url}/payment`, data);
  }

  edit(id: string, data: LoanEdit) {
    return this.http.put<LoanPaymentResponse>(`${this.url}/${id}`, data);
  }

  remove(id: string) {
    return this.http.delete<LoanPaymentResponse>(`${this.url}/${id}`);
  }
}
