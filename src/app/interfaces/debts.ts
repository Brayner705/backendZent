import type { CurrencyCode } from './currency';

export interface DebtsInterface {
  nameDebts: string;
  totalDebt: number;
  interestOption: number;
  percentageInterest: number;
  currency: CurrencyCode;
}

export interface DebtEditInterface {
  nameDebts: string;
  totalDebt: number;
  interestOption: number;
  percentageInterest: number;
  currency: CurrencyCode;
}

export interface DebtUpdateInterface {
  nameDebt: string;
  amountPaid: number;
}

export interface Debt {
  _id: string;
  nameDebts: string;
  totalDebt: number;
  totalPaid: number;
  interest: number;
  percentageInterest: number;
  saveDebtTotal: number;
  percentagePaid: number;
  currency: CurrencyCode;
}
