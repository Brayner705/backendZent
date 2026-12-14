import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, of } from 'rxjs';
import { environment } from '../../environments/environment';

export const priceBCV = signal<number>(0);
export const priceParalelo = signal<number>(0);

interface ExchangeRateResponse {
  bcv: number;
  paralelo: number;
  updatedAt: string;
}

@Injectable({
  providedIn: 'root',
})
export class ExchangeRateService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}exchange-rate`;

  /**
   * Las tasas se piden al backend (que las cachea) para evitar el bloqueo CORS
   * de la API externa desde el navegador. No hay ningún temporizador activo.
   */
  refresh() {
    this.http
      .get<ExchangeRateResponse>(this.url)
      .pipe(catchError(() => of(null)))
      .subscribe((data) => {
        if (!data) return;

        if (Number.isFinite(data.bcv) && data.bcv > 0) priceBCV.set(data.bcv);
        if (Number.isFinite(data.paralelo) && data.paralelo > 0) {
          priceParalelo.set(data.paralelo);
        }
      });
  }
}
