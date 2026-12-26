import {
  ApplicationConfig,
  ErrorHandler,
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localEs from '@angular/common/locales/es';
import { provideEnvironmentNgxMask } from 'ngx-mask';
import { authInterceptor } from './interceptors/auth-interceptor';
import { GlobalErrorHandler } from './services/global-error-handler';
import { SessionService } from './services/session';

registerLocaleData(localEs);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideEnvironmentNgxMask(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAppInitializer(() => inject(SessionService).restoreSession()),
    { provide: LOCALE_ID, useValue: 'es-Es' },
  ],
};
