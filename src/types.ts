export type TransactionType = 'income' | 'expense';

export type TransactionCategory = 
  | 'cash' 
  | 'virtual_wallet' 
  | 'supplier' 
  | 'employee' 
  | 'tax' 
  | 'extra';

export interface Transaction {
  id: number;
  date: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  description: string;
  created_at: string;
}

export interface BalanceSummary {
  category: TransactionCategory;
  total: number;
}

export interface BalanceTotals {
  type: TransactionType;
  total: number;
}

export interface BalanceResponse {
  summary: BalanceSummary[];
  totals: BalanceTotals[];
}
