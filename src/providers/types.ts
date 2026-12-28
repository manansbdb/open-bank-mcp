import type { Account, Balance, Transaction } from "../types.js";

export interface TransactionQuery {
  accountId?: string;
  from?: string;
  to?: string;
  query?: string;
  minAmount?: number;
  maxAmount?: number;
  category?: string;
}

export interface BankProvider {
  readonly id: string;
  readonly name: string;
  isConfigured(): boolean;
  listAccounts(): Promise<Account[]>;
  getBalances(accountId?: string): Promise<Balance[]>;
  listTransactions(query?: TransactionQuery): Promise<Transaction[]>;
}
