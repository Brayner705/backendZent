import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { SessionService } from '../../services/session';
import { ToastService } from '../../services/toast';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly registerUser = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(4)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    repeatPassword: ['', [Validators.required]],
  });

  readonly errorMessage = signal('');
  saving = false;

  saveUser() {
    this.errorMessage.set('');
    this.registerUser.markAllAsTouched();

    const { username, password, repeatPassword } = this.registerUser.getRawValue();
    const repeatControl = this.registerUser.controls.repeatPassword;

    if (password !== repeatPassword) {
      repeatControl.setErrors({ IsNotSame: true });
    } else if (repeatControl.hasError('IsNotSame')) {
      repeatControl.setErrors(null);
    }

    if (this.registerUser.invalid) return;

    this.saving = true;

    this.session.register({ username, password }).subscribe({
      next: (data) => {
        this.saving = false;

        if (data.status) {
          this.toast.success('Cuenta creada. Ya puedes iniciar sesión.');
          this.router.navigate(['/login']);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.saving = false;
        this.errorMessage.set(
          err.error?.error ?? 'No se pudo crear la cuenta. Inténtalo de nuevo.',
        );
      },
    });
  }
}
