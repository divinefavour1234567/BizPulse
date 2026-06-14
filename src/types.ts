/**
 * TypeScript type definitions for BizPulse application
 */

export interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number; // Positive for Credit/Revenue, Negative for Debit/Expense
  balance?: number; // Running balance if available
  category: TransactionCategory;
  isUserCorrected?: boolean;
}

export type TransactionCategory =
  | 'Sales Revenue'
  | 'Supplier Payments'
  | 'Rent'
  | 'Salaries'
  | 'Utilities'
  | 'Loan Repayments'
  | 'Transfers'
  | 'Miscellaneous';

export const TRANSACTION_CATEGORIES: TransactionCategory[] = [
  'Sales Revenue',
  'Supplier Payments',
  'Rent',
  'Salaries',
  'Utilities',
  'Loan Repayments',
  'Transfers',
  'Miscellaneous',
];

export interface FinancialSummary {
  totalRevenue: number;
  totalExpenses: number;
  netCashFlow: number;
  cashRunwayDays: number; // Cash Runway calculated in days based on average daily expenses
}

export interface ExpenseBreakdownItem {
  category: TransactionCategory;
  amount: number;
  percentage: number;
}

export interface TrendDataPoint {
  period: string; // "Week 1", "June" etc. Note: can be formatted as dates or descriptive names
  revenue: number;
  expenses: number;
}

export interface BizPulseInsights {
  plainEnglishSummary: string;
  anomalies: string[];
  recommendations: string[];
  whatsappSummary: string;
}

export interface UserCorrection {
  description: string;
  category: TransactionCategory;
}
