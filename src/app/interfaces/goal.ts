import type { CurrencyCode } from './currency';

export interface Goal {
  _id: string;
  nameGoal: string;
  totalGoal: number;
  totalSaved: number;
  percentage: number;
  currency: CurrencyCode;
}

export interface GoalCreate {
  nameGoal: string;
  totalGoal: number;
  currency: CurrencyCode;
}

export interface GoalUpdate {
  nameGoal: string;
  totalGoal: number;
  currency: CurrencyCode;
}
