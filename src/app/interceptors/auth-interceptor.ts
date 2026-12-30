import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ErrorReporterService } from '../services/error-reporter';
import { SessionService } from '../services/session';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const TRUSTED_CLIENT_HEADER = 'ZentApp';

const isPublicAuthRequest = (url: string) =>
  url.includes('/auth/user/login') ||
  url.includes('/auth/user/record') ||
  url.includes('/auth/biometric/login') ||
  url.includes('/auth/session') ||
  url.includes('/auth/user/logout');

/**
 * Envía las credenciales (cookie httpOnly) en todas las peticiones a la API,
 * añade la cabecera anti-CSRF en métodos que modifican datos y, si el backend
 * responde 401, limpia la sesión y vuelve al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const reporter = inject(ErrorReporterService);
  const session = inject(SessionService);

  const headers = SAFE_METHODS.has(req.method.toUpperCase())
    ? req.headers
    : req.headers.set('X-Requested-With', TRUSTED_CLIENT_HEADER);

  const authRequest = req.clone({ withCredentials: true, headers });

  return next(authRequest).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isPublicAuthRequest(req.url)) {
        session.clearSession();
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
