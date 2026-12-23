import { ErrorHandler, Injectable, inject } from '@angular/core';
import { ErrorReporterService } from './error-reporter';

/**
 * Captura los errores no controlados de Angular y los reporta al grupo de
 * errores de Telegram a través del backend.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly reporter = inject(ErrorReporterService);

  handleError(error: unknown): void {
    console.error(error);
    this.reporter.report(error, 'Angular');
  }
}
