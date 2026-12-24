import { Injectable, signal } from '@angular/core';
import type { CurrencyCode } from '../interfaces/currency';

export type PrimaryCurrencyCode = 'VES' | 'USD';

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

const readStored = (): PrimaryCurrencyCode => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) ?? '';
    return STORED_TO_CODE[stored] === 'USD' ? 'USD' : 'VES';
  } catch {
    return 'VES';
  }
};

@Injectable({
  providedIn: 'root',
})
export class CurrencyService {
  readonly options = CURRENCY_OPTIONS;
  readonly primaryOptions = CURRENCY_OPTIONS.filter(
    (option): option is CurrencyOption & { code: PrimaryCurrencyCode } =>
      option.code === 'VES' || option.code === 'USD',
  );
  readonly selected = signal<PrimaryCurrencyCode>(readStored());

  symbol(code: CurrencyCode | string | null | undefined): string {
    return CURRENCY_OPTIONS.find((option) => option.code === code)?.symbol ?? 'Bs';
  }

  name(code: CurrencyCode | string | null | undefined): string {
    return CURRENCY_OPTIONS.find((option) => option.code === code)?.name ?? 'Bolívares';
  }

  setSelected(code: PrimaryCurrencyCode) {
    this.selected.set(code);

    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Sin almacenamiento disponible: se mantiene en memoria.
    }
  }

  /** Sincroniza la moneda principal devuelta por el backend (solo VES o USD). */
  applyPrimaryCurrency(code: CurrencyCode | string | null | undefined) {
    this.setSelected(code === 'USD' ? 'USD' : 'VES');
  }
}
