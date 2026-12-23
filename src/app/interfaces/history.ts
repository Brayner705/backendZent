import type { CurrencyCode } from './currency';

export interface HistoryEntry {
  _id: string;
  nameMovement: string;
  typeOperation: string;
  money: number;
  currency: CurrencyCode;
  createdAt: string;
}
