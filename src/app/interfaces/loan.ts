import type { CurrencyCode } from './currency';

export interface Loan {
  _id: string;
  nameLoand: string;
  totalLoanded: number;
  totalPaid: number;
  typeLoand: string;
  percentage: number;
  createAt: string;
  currency: CurrencyCode;
}

export interface LoanCreate {
  nameLoand: string;
  amountLoand: number;
  typeLoand: string;
  currency: CurrencyCode;
}

export interface LoanEdit {
  nameLoand: string;
  amountLoand: number;
  typeLoand: string;
  currency: CurrencyCode;
}

export interface LoanPayment {
  nameLoand: string;
  amountLoand: number;
}
