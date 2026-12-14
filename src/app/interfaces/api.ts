import type { Debt } from './debts';
import type { Goal } from './goal';
import type { HistoryEntry } from './history';
import type { Loan } from './loan';

export interface LoginResponse {
  message: string;
  status: string;
  token: string;
  userId: string;
  username: string;
  totalMoney: number;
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
  totalMoney: number;
  username: string;
  lastHistory: HistoryEntry[];
  goal: Pick<Goal, 'nameGoal' | 'percentage'>;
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

export interface IncomeSummaryResponse {
  week1: number;
  week2: number;
  week3: number;
  week4: number;
  week5: number;
  totalIncome: number;
  history: HistoryEntry[];
  status: string;
}

export interface IncomeCreatedResponse {
  message: string;
  status: string;
  user: {
    week1: number;
    week2: number;
    week3: number;
    week4: number;
    week5: number;
    totalIncome: number;
    historiesIncome: HistoryEntry[];
  };
}

export interface SpentResponse {
  message?: string;
  status: string;
  totalSpent: number;
  history: HistoryEntry[];
  week1: number;
  week2: number;
  week3: number;
  week4: number;
  week5: number;
}

export interface DebtsResponse {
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
  allLoans: Loan[];
}

export interface LoanByTypeResponse {
  loan: Loan[];
}

export interface LoanPaymentResponse {
  message: string;
  currentLoans: Loan[];
}
