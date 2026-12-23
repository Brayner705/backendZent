import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from '../services/session';

export const authGuardGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (session.isLogginIn()) {
    return true;
  }

  router.navigate(['/']);
  return false;
};

/** Si hay sesión, la raíz redirige al tablero; las rutas profundas no se tocan. */
export const redirectIfAuthenticated: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  return session.isLogginIn() ? router.createUrlTree(['/dashboard']) : true;
};
