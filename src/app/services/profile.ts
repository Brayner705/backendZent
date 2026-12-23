import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type {
  BalanceSettings,
  BalanceSettingsResponse,
  ProfileResponse,
  ResetResponse,
} from '../interfaces/api';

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

  resetApp() {
    return this.http.post<ResetResponse>(`${this.url}/reset`, {});
  }
}
