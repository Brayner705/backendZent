import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import type { BiometricLoginResponse, BiometricRegisterResponse } from '../interfaces/api';

const TOKEN_KEY = 'zent_biometric_token';
const USERNAME_KEY = 'zent_biometric_username';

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
    // Sin almacenamiento: la credencial solo dura lo que la app esté abierta.
  }
};

const storageRemove = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignorar
  }
};

/**
 * Login con huella del dispositivo.
 *
 * Al activar el bloqueo en Perfil se pide al backend una credencial opaca
 * (nunca la contraseña) que se guarda en este dispositivo. En el login, tras
 * verificar la huella con el sistema operativo, la credencial se intercambia
 * por una cookie de sesión. El backend solo almacena su hash, la rota en cada
 * uso y la caduca a los 60 días.
 */
@Injectable({
  providedIn: 'root',
})
export class BiometricLoginService {
  private readonly http = inject(HttpClient);

  private readonly registerUrl = `${environment.apiUrl}auth/biometric/register`;
  private readonly loginUrl = `${environment.apiUrl}auth/biometric/login`;
  private readonly revokeUrl = `${environment.apiUrl}auth/biometric/revoke`;

  readonly token = signal<string | null>(storageGet(TOKEN_KEY));
  readonly username = signal<string | null>(storageGet(USERNAME_KEY));
  readonly hasCredential = computed(() => !!this.token());

  /** Crea (o renueva) la credencial para este dispositivo. Requiere sesión. */
  registerDevice(username?: string): Observable<BiometricRegisterResponse> {
    return this.http.post<BiometricRegisterResponse>(this.registerUrl, {}).pipe(
      tap((data) => {
        if (!data?.token) return;
        this.saveToken(data.token);
        if (username) this.saveUsername(username);
      }),
    );
  }

  /** Intercambia la credencial guardada por una sesión. Ya validó la huella. */
  login(): Observable<BiometricLoginResponse> {
    const token = this.token();

    return this.http.post<BiometricLoginResponse>(this.loginUrl, { token }).pipe(
      tap((data) => {
        if (data?.token) this.saveToken(data.token);
        if (data?.username) this.saveUsername(data.username);
      }),
    );
  }

  /** Revoca la credencial en el backend y la borra de este dispositivo. */
  revokeDevice(): void {
    const token = this.token();
    this.clearCredential();

    this.http.post(this.revokeUrl, token ? { token } : {}).subscribe({
      error: () => {
        // Si no hay conexión, la credencial caduca sola en el servidor.
      },
    });
  }

  clearCredential(): void {
    storageRemove(TOKEN_KEY);
    storageRemove(USERNAME_KEY);
    this.token.set(null);
    this.username.set(null);
  }

  private saveToken(token: string) {
    storageSet(TOKEN_KEY, token);
    this.token.set(token);
  }

  private saveUsername(username: string) {
    storageSet(USERNAME_KEY, username);
    this.username.set(username);
  }
}
