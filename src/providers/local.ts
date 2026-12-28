import { readdir } from "node:fs/promises";
import path from "node:path";
import { DEMO_ACCOUNTS, DEMO_BALANCES, DEMO_TRANSACTIONS } from "../data/demo.js";
import { parseStatementFile } from "../parsers/detect.js";
import { categorizeAll, loadCustomRules } from "../services/categorizer.js";
import { loadImportedCache } from "../services/store.js";
import type { Account, Balance, Transaction } from "../types.js";
import { envFlag } from "../utils/paths.js";
import type { BankProvider, TransactionQuery } from "./types.js";

const STATEMENT_EXTENSIONS = new Set([".ofx", ".qfx", ".xml", ".sta", ".mt940", ".csv", ".txt"]);

export class LocalProvider implements BankProvider {
  readonly id = "local";
  readonly name = "Local statements (OFX, CAMT.053, MT940, CSV)";

  isConfigured(): boolean {
    return true;
  }

  async listAccounts(): Promise<Account[]> {
    const snapshot = await this.load();
    return snapshot.accounts;
  }

  async getBalances(accountId?: string): Promise<Balance[]> {
    const snapshot = await this.load();
    return accountId ? snapshot.balances.filter((balance) => balance.accountId === accountId) : snapshot.balances;
  }

  async listTransactions(query: TransactionQuery = {}): Promise<Transaction[]> {
    const snapshot = await this.load();
    return filterTransactions(snapshot.transactions, query);
  }

  private async load(): Promise<{ accounts: Account[]; balances: Balance[]; transactions: Transaction[] }> {
    const accounts: Account[] = [];
    const balances: Balance[] = [];
    const transactions: Transaction[] = [];

    if (envFlag("OPEN_BANK_DEMO") || process.argv.includes("--demo")) {
      accounts.push(...DEMO_ACCOUNTS);
      balances.push(...DEMO_BALANCES);
      transactions.push(...DEMO_TRANSACTIONS);
    }

    const dataDir = process.env["OPEN_BANK_DATA_DIR"];
    if (dataDir) {
      const files = await listStatementFiles(dataDir);
      for (const file of files) {
        try {
          const parsed = await parseStatementFile(file);
          accounts.push(...parsed.accounts);
          balances.push(...parsed.balances);
          transactions.push(...parsed.transactions);
        } catch {
          // Skip unreadable files so one bad statement does not hide the rest.
        }
      }
    }

    const imported = await loadImportedCache();
    accounts.push(...imported.accounts);
    balances.push(...imported.balances);
    transactions.push(...imported.transactions);

    const rules = await loadCustomRules();
    return {
      accounts: uniqueById(accounts),
      balances: uniqueBalances(balances),
      transactions: categorizeAll(uniqueById(transactions), rules),
    };
  }
}

async function listStatementFiles(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && STATEMENT_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
      .map((entry) => path.join(dir, entry.name));
  } catch {
    return [];
  }
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(item.id, item);
  }
  return [...map.values()];
}

function uniqueBalances(items: Balance[]): Balance[] {
  const map = new Map<string, Balance>();
  for (const item of items) {
    map.set(item.accountId, item);
  }
  return [...map.values()];
}

export function filterTransactions(transactions: Transaction[], query: TransactionQuery): Transaction[] {
  return transactions
    .filter((tx) => (query.accountId ? tx.accountId === query.accountId : true))
    .filter((tx) => (query.from ? tx.date >= query.from : true))
    .filter((tx) => (query.to ? tx.date <= query.to : true))
    .filter((tx) => (query.category ? tx.category === query.category : true))
    .filter((tx) => (query.minAmount !== undefined ? tx.amount >= query.minAmount : true))
    .filter((tx) => (query.maxAmount !== undefined ? tx.amount <= query.maxAmount : true))
    .filter((tx) => {
      if (!query.query) {
        return true;
      }
      const haystack = `${tx.description} ${tx.merchant ?? ""} ${tx.counterparty ?? ""}`.toLowerCase();
      return haystack.includes(query.query.toLowerCase());
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
