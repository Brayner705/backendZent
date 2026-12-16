import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { isAuthenticated } from '../services/session';

const isPublicAuthRequest = (url: string) =>
  url.includes('/auth/user/login') || url.includes('/auth/user/record');

/**
 * Añade el JWT a todas las peticiones y, si el backend responde 401,
 * limpia la sesión y vuelve al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const token = localStorage.getItem('token');

  const authRequest = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authRequest).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isPublicAuthRequest(req.url)) {
        localStorage.removeItem('token');
        localStorage.removeItem('user_id');
        isAuthenticated.set(false);
        router.navigate(['/login']);
      }

      return throwError(() => error);
    }),
  );
};
