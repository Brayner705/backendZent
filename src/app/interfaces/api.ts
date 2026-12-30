import type { CurrencyBalances, CurrencyTotals, CurrencyWeeks } from './currency';
import type { PrimaryCurrencyCode } from '../services/currency';
import type { Debt } from './debts';
import type { Goal } from './goal';
import type { HistoryEntry } from './history';
import type { Loan } from './loan';

export interface LoginResponse {
  message: string;
  status: string;
  userId: string;
  username: string;
  totalMoney: number;
}

export interface SessionResponse {
  userId: string;
  username: string;
}

export interface BiometricRegisterResponse {
  message: string;
  status: string;
  token: string;
  expiresAt: string;
}

export interface BiometricLoginResponse {
  message: string;
  status: string;
  userId: string;
  username: string;
  token: string;
  expiresAt: string;
}

export interface RegisterResponse {
  message: string;
  status: boolean;
  user: {
    _id: string;
    username: string;
    totalMoney: number;
  };
}

export interface DashboardResponse {
  balances: CurrencyBalances;
  primaryCurrency?: PrimaryCurrencyCode;
  username: string;
  lastHistory: HistoryEntry[];
  goal: Goal;
}

export interface BalanceSettings {
  debts: boolean;
  loans: boolean;
  savings: boolean;
}

export interface ProfileResponse {
  username: string;
  createdAt?: string;
  balanceSettings: BalanceSettings;
  preferredCurrency?: PrimaryCurrencyCode;
}

export interface PrimaryCurrencyResponse {
  message: string;
  primaryCurrency: PrimaryCurrencyCode;
  preferredCurrency?: PrimaryCurrencyCode;
}

export interface BalanceSettingsResponse {
  message: string;
  balanceSettings: BalanceSettings;
}

export interface ResetResponse {
  message: string;
  status: string;
}

export interface HistoryPageResponse {
  items: HistoryEntry[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface MovementSummaryResponse {
  message?: string;
  status: string;
  weeks: CurrencyWeeks;
  totals: CurrencyTotals;
  history: HistoryEntry[];
}

export interface DebtsResponse {
  message?: string;
  userDebts: Debt[];
  status: string;
}

export interface DebtUpdateResponse {
  message: string;
  status: string;
  currentDebts: Debt[];
  debt: Debt;
}

export interface GoalsResponse {
  message: string;
  goals: Goal[];
}

export interface LoansResponse {
  message?: string;
  allLoans: Loan[];
}

export interface LoanByTypeResponse {
  loan: Loan[];
}

export interface LoanPaymentResponse {
  message?: string;
  currentLoans: Loan[];
  loan?: Loan;
}
