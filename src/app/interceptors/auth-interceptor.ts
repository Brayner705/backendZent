import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ErrorReporterService } from '../services/error-reporter';
import { isAuthenticated } from '../services/session';

const isPublicAuthRequest = (url: string) =>
  url.includes('/auth/user/login') || url.includes('/auth/user/record');

/**
 * Añade el JWT a todas las peticiones y, si el backend responde 401,
 * limpia la sesión y vuelve al login. También reporta fallos de red y
 * respuestas 5xx al grupo de errores.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const reporter = inject(ErrorReporterService);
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

      const isErrorReportRequest = req.url.includes('/errors/report');
      if (!isErrorReportRequest && (error.status === 0 || error.status >= 500)) {
        reporter.report(error, `HTTP ${error.status} ${req.method} ${req.url}`);
      }

      return throwError(() => error);
    }),
  );
};
