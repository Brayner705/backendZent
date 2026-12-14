import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { SessionService } from '../../services/session';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly loginUser = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(4)]],
    password: ['', [Validators.required]],
  });

  readonly errorMessage = signal('');
  loading = false;

  login() {
    this.errorMessage.set('');

    if (this.loginUser.invalid) {
      this.loginUser.markAllAsTouched();
      return;
    }

    this.loading = true;

    this.session.login(this.loginUser.getRawValue()).subscribe({
      next: (data) => {
        this.session.saveSession(data.userId, data.token);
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
}
