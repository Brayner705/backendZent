import { Injectable, signal } from '@angular/core';
import type { CurrencyCode } from '../interfaces/currency';

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  name: string;
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'VES', symbol: 'Bs', name: 'Bolívares' },
  { code: 'USD', symbol: '$', name: 'Dólar' },
  { code: 'PEN', symbol: 'S/', name: 'Soles' },
];

const STORAGE_KEY = 'coinSelected';

const STORED_TO_CODE: Record<string, CurrencyCode> = {
  Bs: 'VES',
  $: 'USD',
  'S/': 'PEN',
  VES: 'VES',
  USD: 'USD',
  PEN: 'PEN',
};

const readStored = (): CurrencyCode => {
  try {
    return STORED_TO_CODE[localStorage.getItem(STORAGE_KEY) ?? ''] ?? 'VES';
  } catch {
    return 'VES';
  }
};

@Injectable({
  providedIn: 'root',
})
export class CurrencyService {
  readonly options = CURRENCY_OPTIONS;
  readonly selected = signal<CurrencyCode>(readStored());

  symbol(code: CurrencyCode | string | null | undefined): string {
    return CURRENCY_OPTIONS.find((option) => option.code === code)?.symbol ?? 'Bs';
  }

  name(code: CurrencyCode | string | null | undefined): string {
    return CURRENCY_OPTIONS.find((option) => option.code === code)?.name ?? 'Bolívares';
  }

  setSelected(code: CurrencyCode) {
    this.selected.set(code);

    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Sin almacenamiento disponible: se mantiene en memoria.
    }
  }
}
