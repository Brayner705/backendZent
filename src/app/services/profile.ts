import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { ProfileResponse, ResetResponse } from '../interfaces/api';

@Injectable({
  providedIn: 'root',
})
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}profile`;

  getProfile() {
    return this.http.get<ProfileResponse>(this.url);
  }

  resetApp() {
    return this.http.post<ResetResponse>(`${this.url}/reset`, {});
  }
}
