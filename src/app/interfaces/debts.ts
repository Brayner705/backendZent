export interface DebtsInterface {
  nameDebts: string;
  totalDebt: number;
  interestOption: number;
  percentageInterest: number;
}

export interface DebtUpdateInterface {
  nameDebt: string;
  amountPaid: number;
  coinSelected: string;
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
}
