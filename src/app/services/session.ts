import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import type {
  DashboardResponse,
  LoginResponse,
  RegisterResponse,
  SessionResponse,
} from '../interfaces/api';
import { CacheService } from './cache';

const USER_ID_KEY = 'user_id';
const LEGACY_TOKEN_KEY = 'token';
const SESSION_HINT_KEY = 'zent_session_hint';
const LOGGED_OUT_KEY = 'zent_session_logged_out';
const LOGOUT_TIMEOUT_MS = 5000;

const storageGet = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const storageSet = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sin almacenamiento local: la sesión sigue funcionando en memoria.
  }
};

const storageRemove = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignorar
  }
};

/** Estado de sesión compartido por toda la app (cookie httpOnly validada). */
export const isAuthenticated = signal(false);

@Injectable({
  providedIn: 'root',
})
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly cache = inject(CacheService);

  private readonly loginUrl = `${environment.apiUrl}auth/user/login`;
  private readonly registerUrl = `${environment.apiUrl}auth/user/record`;
  private readonly dashboardUrl = `${environment.apiUrl}auth/dashboard`;
  private readonly sessionUrl = `${environment.apiUrl}auth/session`;
  private readonly logoutUrl = `${environment.apiUrl}auth/user/logout`;

  readonly isLoggin = isAuthenticated;

  private logoutAttempt = 0;

  login(credentials: { username: string; password: string }) {
    return this.http.post<LoginResponse>(this.loginUrl, credentials);
  }

  register(data: { username: string; password: string }) {
    return this.http.post<RegisterResponse>(this.registerUrl, data);
  }

  getDashboard() {
    return this.http.get<DashboardResponse>(this.dashboardUrl);
  }

  /**
   * Hidrata la sesión antes de arrancar el router. El JWT viaja en una cookie
   * httpOnly que JavaScript no puede leer, así que se pregunta al backend.
   */
  async restoreSession(): Promise<void> {
    this.removeLegacyToken();

    if (storageGet(LOGGED_OUT_KEY) === '1') {
      await this.completePendingLogout();
      return;
    }

    try {
      const data = await firstValueFrom(this.http.get<SessionResponse>(this.sessionUrl));
      this.writeUserId(data.userId);
      storageSet(SESSION_HINT_KEY, '1');
      isAuthenticated.set(true);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.clearLocalSession();
        return;
      }

      // Sin conexión o error temporal: si había una sesión previa se mantiene
      // la vista local para poder consultar la caché; el backend seguirá
      // protegiendo los datos y un 401 posterior cerrará la sesión.
      if (storageGet(SESSION_HINT_KEY) === '1') {
        isAuthenticated.set(true);
      } else {
        this.clearLocalSession();
      }
    }
  }

  saveSession(userId: string) {
    this.logoutAttempt += 1;
    this.removeLegacyToken();
    storageRemove(LOGGED_OUT_KEY);
    this.cache.clearAll();
    this.writeUserId(userId);
    storageSet(SESSION_HINT_KEY, '1');
    isAuthenticated.set(true);
  }

  logout(): void {
    const attempt = ++this.logoutAttempt;
    this.clearLocalSession();

    this.http
      .post(this.logoutUrl, {})
      .pipe(timeout(LOGOUT_TIMEOUT_MS))
      .subscribe({
        next: () => {
          if (attempt === this.logoutAttempt) storageRemove(LOGGED_OUT_KEY);
        },
        error: (error) => {
          if (attempt !== this.logoutAttempt) return;

          if (error instanceof HttpErrorResponse && error.status === 401) {
            storageRemove(LOGGED_OUT_KEY);
          } else {
            // Si no se pudo borrar la cookie en el servidor, se marca para no
            // volver a iniciar sesión automáticamente al reabrir la app.
            storageSet(LOGGED_OUT_KEY, '1');
          }
        },
      });
  }

  /** Limpieza local (por ejemplo tras un 401); no necesita llamar al backend. */
  clearSession(): void {
    this.logoutAttempt += 1;
    this.clearLocalSession();
  }

  isLogginIn(): boolean {
    return isAuthenticated();
  }

  private async completePendingLogout(): Promise<void> {
    this.clearLocalSession();

    try {
      await firstValueFrom(this.http.post(this.logoutUrl, {}).pipe(timeout(LOGOUT_TIMEOUT_MS)));
      storageRemove(LOGGED_OUT_KEY);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        storageRemove(LOGGED_OUT_KEY);
      }
    }
  }

  private clearLocalSession(): void {
    storageRemove(USER_ID_KEY);
    storageRemove(LEGACY_TOKEN_KEY);
    storageRemove(SESSION_HINT_KEY);
    this.cache.clearAll();
    isAuthenticated.set(false);
  }

  private writeUserId(userId: string): void {
    storageSet(USER_ID_KEY, userId);
  }

  private removeLegacyToken(): void {
    // La versión anterior guardaba el JWT en localStorage; se elimina siempre.
    storageRemove(LEGACY_TOKEN_KEY);
  }
}
