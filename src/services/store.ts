import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Account, Balance, ParsedStatement, Transaction } from "../types.js";

interface CacheFile {
  accounts: Account[];
  balances: Balance[];
  transactions: Transaction[];
}

function cachePath(): string {
  const dataDir = process.env["OPEN_BANK_DATA_DIR"] ?? process.cwd();
  return path.join(dataDir, ".open-bank-cache", "imported.json");
}

export async function loadImportedCache(): Promise<CacheFile> {
  try {
    const raw = await readFile(cachePath(), "utf8");
    const parsed = JSON.parse(raw) as CacheFile;
    return {
      accounts: parsed.accounts ?? [],
      balances: parsed.balances ?? [],
      transactions: parsed.transactions ?? [],
    };
  } catch {
    return { accounts: [], balances: [], transactions: [] };
  }
}

export async function saveImportedStatement(statement: ParsedStatement): Promise<void> {
  const current = await loadImportedCache();
  const accounts = mergeById(current.accounts, statement.accounts);
  const balances = mergeBalances(current.balances, statement.balances);
  const transactions = mergeById(current.transactions, statement.transactions);
  const file = cachePath();
  await mkdir(path.dirname(file), { recursive: true });
  const payload: CacheFile = { accounts, balances, transactions };
  await writeFile(file, JSON.stringify(payload, null, 2), "utf8");
}

function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map(existing.map((item) => [item.id, item]));
  for (const item of incoming) {
    map.set(item.id, item);
  }
  return [...map.values()];
}

function mergeBalances(existing: Balance[], incoming: Balance[]): Balance[] {
  const map = new Map(existing.map((item) => [item.accountId, item]));
  for (const item of incoming) {
    map.set(item.accountId, item);
  }
  return [...map.values()];
}
