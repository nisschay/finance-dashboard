export type UserRole = "viewer" | "analyst" | "admin";
export type UserStatus = "active" | "inactive";
export type RecordType = "income" | "expense";

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
}

export interface RecordInput {
  amount: number;
  type: RecordType;
  category: string;
  date: string;
  notes: string | null;
}

export interface FinancialRecord extends RecordInput {
  id: number;
}

export interface RecordFilters {
  type?: string;
  category?: string;
  from_date?: string;
  to_date?: string;
}

export interface RecordsPage {
  records: FinancialRecord[];
  total: number;
}

export interface Summary {
  total_income: number;
  total_expenses: number;
  net_balance: number;
  total_records: number;
}

export interface CategoryTotals {
  category: string;
  income: number;
  expenses: number;
}

export interface MonthTotals {
  /** YYYY-MM */
  month: string;
  income: number;
  expenses: number;
  net: number;
}
