import { computed, effect, Injectable, signal } from '@angular/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AndroidBiometryStrength,
  BiometricAuth,
  BiometryError,
  BiometryErrorType,
  type CheckBiometryResult,
} from '@aparajita/capacitor-biometric-auth';
import { isAuthenticated } from './session';

const LOCK_STORAGE_KEY = 'app_lock_enabled';

const readLockPreference = (): boolean => {
  try {
    return localStorage.getItem(LOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Bloqueo local de la app con la biometría del dispositivo (huella/Face ID)
 * o con su PIN, patrón o contraseña. La sesión sigue guardada: esto solo
 * impide ver y usar la interfaz hasta desbloquear.
 */
@Injectable({
  providedIn: 'root',
})
export class AppLockService {
  readonly isNative = Capacitor.isNativePlatform();

  readonly enabled = signal(readLockPreference());
  readonly isLocked = signal(false);
  readonly isAuthenticating = signal(false);
  readonly checked = signal(false);
  readonly biometry = signal<CheckBiometryResult | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly errorKind = signal<'cancelled' | 'error' | null>(null);

  /** Hay huella/Face ID registrado o, al menos, un PIN/patrón en el teléfono. */
  readonly available = computed(() => {
    const info = this.biometry();
    return !!info && (info.isAvailable || info.deviceIsSecure);
  });

  private initialized = false;
  private ignoreNextActive = false;
  private listener?: PluginListenerHandle;

  constructor() {
    // Si la sesión caduca o se cierra sesión, no debe quedar una pantalla de
    // bloqueo tapando el login.
    effect(() => {
      if (!isAuthenticated() && this.isLocked()) {
        this.isLocked.set(false);
        this.clearError();
      }
    });
  }

  async init(): Promise<void> {
    if (!this.isNative || this.initialized) return;
    this.initialized = true;

    const shouldLock = this.enabled() && isAuthenticated();
    if (shouldLock) this.isLocked.set(true);

    try {
      this.listener = await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        this.handleAppStateChange(isActive);
      });
    } catch {
      // Sin listener nativo el bloqueo de arranque sigue funcionando.
    }

    void this.refreshAvailability();

    if (shouldLock) void this.unlock();
  }

  async refreshAvailability(): Promise<boolean> {
    if (!this.isNative) {
      this.checked.set(true);
      return false;
    }

    try {
      this.biometry.set(await BiometricAuth.checkBiometry());
    } catch {
      this.biometry.set(null);
    } finally {
      this.checked.set(true);
    }

    return this.available();
  }

  /** Pide autenticación y, solo si el usuario la supera, activa el bloqueo. */
  async enable(): Promise<boolean> {
    if (!this.isNative) {
      this.setError('error', 'El desbloqueo solo está disponible en la app móvil.');
      return false;
    }

    if (!(await this.refreshAvailability())) {
      this.setError(
        'error',
        'Configura una huella, rostro o PIN/patrón en tu teléfono para activar el bloqueo.',
      );
      return false;
    }

    const authenticated = await this.prompt();
    if (!authenticated) return false;

    try {
      localStorage.setItem(LOCK_STORAGE_KEY, '1');
    } catch {
      this.setError('error', 'No se pudo guardar la preferencia en este dispositivo.');
      return false;
    }

    this.enabled.set(true);
    this.clearError();
    return true;
  }

  disable(): void {
    try {
      localStorage.removeItem(LOCK_STORAGE_KEY);
    } catch {
      // La preferencia se desactiva igualmente en memoria.
    }

    this.enabled.set(false);
    this.isLocked.set(false);
    this.clearError();
  }

  /** Intenta desbloquear la pantalla de bloqueo actual. */
  unlock(): Promise<boolean> {
    return this.prompt();
  }

  /**
   * Pide huella/Face ID/PIN sin depender de la pantalla de bloqueo.
   * Lo usa el login biométrico de la pantalla de inicio de sesión.
   */
  authenticate(): Promise<boolean> {
    return this.prompt();
  }

  /** Limpia el estado local al cerrar sesión desde la pantalla de bloqueo. */
  reset(): void {
    this.isLocked.set(false);
    this.ignoreNextActive = false;
    this.clearError();
  }

  clearError(): void {
    this.errorMessage.set(null);
    this.errorKind.set(null);
  }

  async destroy(): Promise<void> {
    await this.listener?.remove();
    this.listener = undefined;
  }

  private handleAppStateChange(isActive: boolean): void {
    if (!this.enabled() || !isAuthenticated()) return;

    if (!isActive) {
      // El propio diálogo nativo de huella/PIN pone la app en segundo plano:
      // no hay que confundirlo con que el usuario salió de la app.
      if (this.isAuthenticating()) {
        this.ignoreNextActive = true;
        return;
      }

      this.isLocked.set(true);
      this.clearError();
      return;
    }

    if (this.ignoreNextActive) {
      this.ignoreNextActive = false;
      return;
    }

    this.checked.set(false);
    void this.refreshAvailability();

    if (this.isLocked() && !this.isAuthenticating()) {
      void this.unlock();
    }
  }

  private async prompt(): Promise<boolean> {
    if (!this.isNative || this.isAuthenticating()) return false;

    this.isAuthenticating.set(true);
    this.clearError();

    try {
      await BiometricAuth.authenticate({
        reason: 'Desbloquea Zent para acceder a tus finanzas',
        cancelTitle: 'Cancelar',
        allowDeviceCredential: true,
        iosFallbackTitle: 'Usar código',
        androidTitle: 'Desbloquear Zent',
        androidSubtitle: 'Usa tu huella o el PIN del teléfono',
        androidConfirmationRequired: false,
        androidBiometryStrength: AndroidBiometryStrength.weak,
      });

      this.isLocked.set(false);
      return true;
    } catch (error) {
      const code = error instanceof BiometryError ? error.code : undefined;
      const cancelled =
        code === BiometryErrorType.userCancel ||
        code === BiometryErrorType.systemCancel ||
        code === BiometryErrorType.appCancel;

      if (cancelled) {
        this.setError(
          'cancelled',
          'Desbloqueo cancelado. Pulsa «Desbloquear» para intentarlo de nuevo.',
        );
      } else {
        this.setError('error', this.describeError(code));
      }

      return false;
    } finally {
      this.isAuthenticating.set(false);
    }
  }

  private setError(kind: 'cancelled' | 'error', message: string): void {
    this.errorKind.set(kind);
    this.errorMessage.set(message);
  }

  private describeError(code: BiometryErrorType | undefined): string {
    switch (code) {
      case BiometryErrorType.authenticationFailed:
        return 'No se reconoció tu huella o rostro. Inténtalo de nuevo.';
      case BiometryErrorType.biometryLockout:
        return 'Demasiados intentos. Usa el PIN o patrón del teléfono o espera unos segundos.';
      case BiometryErrorType.biometryNotAvailable:
        return 'La autenticación biométrica no está disponible en este dispositivo.';
      case BiometryErrorType.biometryNotEnrolled:
        return 'No hay huella o rostro registrado. Puedes usar el PIN o patrón del teléfono.';
      case BiometryErrorType.passcodeNotSet:
      case BiometryErrorType.noDeviceCredential:
        return 'Configura un PIN, patrón o contraseña en tu teléfono para poder desbloquear la app.';
      default:
        return 'No se pudo desbloquear. Inténtalo de nuevo.';
    }
  }
}
