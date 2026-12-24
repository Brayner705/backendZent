import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type {
  BalanceSettings,
  BalanceSettingsResponse,
  PrimaryCurrencyResponse,
  ProfileResponse,
  ResetResponse,
} from '../interfaces/api';
import type { PrimaryCurrencyCode } from '../services/currency';

@Injectable({
  providedIn: 'root',
})
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}profile`;

  getProfile() {
    return this.http.get<ProfileResponse>(this.url);
  }

  updateBalanceSettings(settings: BalanceSettings) {
    return this.http.put<BalanceSettingsResponse>(`${this.url}/balance-settings`, settings);
  }

  updatePrimaryCurrency(currency: PrimaryCurrencyCode) {
    return this.http.put<PrimaryCurrencyResponse>(`${this.url}/primary-currency`, { currency });
  }

  resetApp() {
    return this.http.post<ResetResponse>(`${this.url}/reset`, {});
  }
}
