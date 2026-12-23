import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import type { DashboardResponse, LoginResponse, RegisterResponse } from '../interfaces/api';
import { CacheService } from './cache';

/** Estado de sesión compartido por toda la app (token presente en localStorage). */
export const isAuthenticated = signal<boolean>(!!localStorage.getItem('token'));

@Injectable({
  providedIn: 'root',
})
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly cache = inject(CacheService);

  private readonly loginUrl = `${environment.apiUrl}auth/user/login`;
  private readonly registerUrl = `${environment.apiUrl}auth/user/record`;
  private readonly dashboardUrl = `${environment.apiUrl}auth/dashboard`;

  readonly isLoggin = isAuthenticated;

  login(credentials: { username: string; password: string }) {
    return this.http.post<LoginResponse>(this.loginUrl, credentials);
  }

  register(data: { username: string; password: string }) {
    return this.http.post<RegisterResponse>(this.registerUrl, data);
  }

  getDashboard() {
    return this.http.get<DashboardResponse>(this.dashboardUrl);
  }

  saveSession(userId: string, token: string) {
    this.cache.clearAll();
    localStorage.setItem('user_id', userId);
    localStorage.setItem('token', token);

    isAuthenticated.set(true);
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user_id');

    this.cache.clearAll();
    isAuthenticated.set(false);
  }

  isLogginIn(): boolean {
    return isAuthenticated();
  }
}
