export type RegionId = "europe" | "south_america";

export type AccountType =
  | "checking"
  | "savings"
  | "credit"
  | "investment"
  | "wallet"
  | "other";

export type TransactionStatus = "booked" | "pending";

export type CategoryId =
  | "groceries"
  | "housing"
  | "utilities"
  | "transport"
  | "dining"
  | "subscriptions"
  | "health"
  | "income"
  | "transfers"
  | "taxes"
  | "shopping"
  | "entertainment"
  | "bank_fees"
  | "uncategorized";

export type RecurringCadence = "weekly" | "biweekly" | "monthly" | "annual";

export interface CountryInfo {
  code: string;
  name: string;
  namePt: string;
  region: RegionId;
  currencies: string[];
  rails: string[];
  liveProviders: string[];
}

export interface Account {
  id: string;
  provider: string;
  name: string;
  type: AccountType;
  currency: string;
  country?: string;
  institution?: string;
  ibanMasked?: string;
  accountNumberMasked?: string;
}

export interface Balance {
  accountId: string;
  currency: string;
  current: number;
  available?: number;
  asOf: string;
}

export interface Transaction {
  id: string;
  accountId: string;
  date: string;
  amount: number;
  currency: string;
  description: string;
  merchant?: string;
  category: CategoryId;
  status: TransactionStatus;
  counterparty?: string;
}

export interface Category {
  id: CategoryId;
  name: string;
  namePt: string;
  kind: "income" | "expense" | "transfer";
}

export interface RecurringSeries {
  id: string;
  accountId: string;
  merchant: string;
  category: CategoryId;
  currency: string;
  cadence: RecurringCadence;
  averageAmount: number;
  lastAmount: number;
  lastDate: string;
  nextExpectedDate: string;
  occurrences: number;
  priceChanged: boolean;
  previousAmount?: number;
}

export interface CurrencyCashflow {
  currency: string;
  income: number;
  expenses: number;
  net: number;
  savingsRate: number;
  byCategory: Record<string, number>;
}

export interface CashflowSummary {
  from: string;
  to: string;
  currencies: CurrencyCashflow[];
  anomalies: SpendingAnomaly[];
}

export interface SpendingAnomaly {
  currency: string;
  category: CategoryId;
  currentSpend: number;
  baselineSpend: number;
  ratio: number;
  message: string;
}

export interface BudgetDefinition {
  category: CategoryId;
  currency: string;
  monthlyLimit: number;
}

export interface BudgetStatus {
  category: CategoryId;
  currency: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  utilization: number;
  status: "ok" | "warning" | "exceeded";
}

export interface Page<T> {
  total: number;
  count: number;
  offset: number;
  limit: number;
  items: T[];
  has_more: boolean;
  next_offset?: number;
}

export interface ParsedStatement {
  source: string;
  format: StatementFormat;
  accounts: Account[];
  balances: Balance[];
  transactions: Transaction[];
}

export type StatementFormat = "ofx" | "qfx" | "camt053" | "mt940" | "csv";

export interface ProviderInfo {
  id: string;
  name: string;
  regions: RegionId[];
  live: boolean;
  requiresCredentials: boolean;
  configured: boolean;
  readOnly: true;
  description: string;
}
