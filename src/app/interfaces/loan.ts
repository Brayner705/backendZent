export interface Loan {
  _id: string;
  nameLoand: string;
  totalLoanded: number;
  totalPaid: number;
  typeLoand: string;
  percentage: number;
  createAt: string;
}

export interface LoanCreate {
  nameLoand: string;
  amountLoand: number;
  typeLoand: string;
}

export interface LoanPayment {
  nameLoand: string;
  amountLoand: number;
  currentCoin: string;
}
