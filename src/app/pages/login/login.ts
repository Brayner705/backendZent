import { Component, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { SessionService } from '../../services/session';
import { AppLockService } from '../../services/app-lock';
import { BiometricLoginService } from '../../services/biometric-login';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnInit {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly appLock = inject(AppLockService);
  readonly biometric = inject(BiometricLoginService);

  readonly loginUser = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(4)]],
    password: ['', [Validators.required]],
  });

  readonly errorMessage = signal('');
  readonly biometricLoading = signal(false);
  loading = false;

  ngOnInit(): void {
    if (this.appLock.isNative && this.biometric.hasCredential()) {
      void this.appLock.refreshAvailability();
    }
  }

  login() {
    this.errorMessage.set('');

    if (this.loginUser.invalid) {
      this.loginUser.markAllAsTouched();
      return;
    }

    this.loading = true;

    this.session.login(this.loginUser.getRawValue()).subscribe({
      next: (data) => {
        this.session.saveSession(data.userId);
        this.router.navigate(['/dashboard']);
        this.loading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.loading = false;

        if (err.status === 401 || err.status === 404) {
          this.errorMessage.set('Usuario o contraseña incorrectos.');
        } else if (err.status === 429) {
          this.errorMessage.set('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.');
        } else {
          this.errorMessage.set('No se pudo iniciar sesión. Inténtalo de nuevo.');
        }
      },
    });
  }

  /**
   * Inicia sesión con la huella ya registrada en el teléfono: primero el
   * sistema valida la huella y solo después se canjea la credencial guardada.
   */
  async loginWithBiometrics() {
    if (this.biometricLoading() || this.loading) return;

    this.errorMessage.set('');
    this.biometricLoading.set(true);

    const authenticated = await this.appLock.authenticate();

    if (!authenticated) {
      const message = this.appLock.errorMessage();
      if (message) this.errorMessage.set(message);
      this.appLock.clearError();
      this.biometricLoading.set(false);
      return;
    }

    this.biometric.login().subscribe({
      next: (data) => {
        this.session.saveSession(data.userId);
        this.biometricLoading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err: HttpErrorResponse) => {
        this.biometricLoading.set(false);

        if (err.status === 401) {
          this.biometric.clearCredential();
          this.errorMessage.set(
            'La huella guardada ya no es válida. Inicia con tu usuario y contraseña.',
          );
        } else if (err.status === 429) {
          this.errorMessage.set('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.');
        } else {
          this.errorMessage.set(
            'No se pudo entrar con huella. Inténtalo de nuevo o usa tu contraseña.',
          );
        }
      },
    });
  }
}
