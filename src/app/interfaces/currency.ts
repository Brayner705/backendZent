export type CurrencyCode = 'VES' | 'USD' | 'PEN';

export interface CurrencyWeeks {
  VES: number[];
  USD: number[];
  PEN: number[];
}

export interface CurrencyTotals {
  VES: number;
  USD: number;
  PEN: number;
}

export interface CurrencyBalances {
  VES: number;
  USD: number;
  PEN: number;
}
