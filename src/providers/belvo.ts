import { BELVO_PRODUCTION_URL, BELVO_SANDBOX_URL } from "../constants.js";
import { categorizeAll, loadCustomRules } from "../services/categorizer.js";
import type { Account, AccountType, Balance, Transaction } from "../types.js";
import { OpenBankError } from "../utils/errors.js";
import { httpRequest } from "../utils/http.js";
import { isoDate } from "../utils/money.js";
import { splitCsvEnv } from "../utils/paths.js";
import { maskAccountNumber } from "../utils/redact.js";
import { filterTransactions } from "./local.js";
import type { BankProvider, TransactionQuery } from "./types.js";

interface BelvoAccount {
  id: string;
  link?: string;
  name?: string;
  category?: string;
  currency?: string;
  number?: string;
  institution?: { name?: string };
  balance?: { current?: number; available?: number };
  collected_at?: string;
}

interface BelvoTx {
  id: string;
  account?: { id?: string } | string;
  amount?: number;
  type?: string;
  description?: string;
  currency?: string;
  value_date?: string;
  accounting_date?: string;
  merchant?: { name?: string };
  status?: string;
}

interface Paginated<T> {
  results?: T[];
  next?: string | null;
}

export class BelvoProvider implements BankProvider {
  readonly id = "belvo";
  readonly name = "Belvo LATAM Open Finance";

  isConfigured(): boolean {
    return Boolean(process.env["BELVO_SECRET_ID"] && process.env["BELVO_SECRET_PASSWORD"]);
  }

  async listAccounts(): Promise<Account[]> {
    this.assertConfigured();
    const raw = await this.fetchAccounts();
    return raw.map((item) => {
      const account: Account = {
        id: item.id,
        provider: this.id,
        name: item.name ?? "Belvo account",
        type: mapCategory(item.category),
        currency: item.currency ?? "BRL",
        institution: item.institution?.name,
      };
      const masked = maskAccountNumber(item.number);
      if (masked) {
        account.accountNumberMasked = masked;
      }
      return account;
    });
  }

  async getBalances(accountId?: string): Promise<Balance[]> {
    const raw = await this.fetchAccounts();
    return raw
      .filter((item) => (accountId ? item.id === accountId : true))
      .map((item) => ({
        accountId: item.id,
        currency: item.currency ?? "BRL",
        current: item.balance?.current ?? 0,
        available: item.balance?.available,
        asOf: isoDate(item.collected_at ?? new Date().toISOString()),
      }));
  }

  async listTransactions(query: TransactionQuery = {}): Promise<Transaction[]> {
    this.assertConfigured();
    const rules = await loadCustomRules();
    const collected: Transaction[] = [];
    const links = splitCsvEnv("BELVO_LINK_IDS");
    const linkFilter = links.length > 0 ? links : [undefined];
    for (const link of linkFilter) {
      let page = 1;
      let hasMore = true;
      while (hasMore) {
        const response = await this.get<Paginated<BelvoTx> | BelvoTx[]>("/api/transactions/", {
          page: String(page),
          page_size: "100",
          link,
          account: query.accountId,
          value_date__gte: query.from,
          value_date__lte: query.to,
        });
        const rows = Array.isArray(response) ? response : (response.results ?? []);
        for (const item of rows) {
          const accountId = typeof item.account === "string" ? item.account : (item.account?.id ?? query.accountId ?? "unknown");
          const outflow = (item.type ?? "OUTFLOW").toUpperCase() === "OUTFLOW";
          const amountAbs = Math.abs(item.amount ?? 0);
          const tx: Transaction = {
            id: item.id,
            accountId,
            date: isoDate(item.value_date ?? item.accounting_date ?? ""),
            amount: outflow ? -amountAbs : amountAbs,
            currency: item.currency ?? "BRL",
            description: item.description ?? "Transaction",
            category: "uncategorized",
            status: item.status === "PENDING" ? "pending" : "booked",
          };
          if (item.merchant?.name) {
            tx.merchant = item.merchant.name;
          }
          collected.push(tx);
        }
        hasMore = !Array.isArray(response) && Boolean(response.next) && rows.length > 0;
        page += 1;
        if (page > 50) {
          break;
        }
      }
    }
    return filterTransactions(categorizeAll(collected, rules), query);
  }

  private async fetchAccounts(): Promise<BelvoAccount[]> {
    this.assertConfigured();
    const links = splitCsvEnv("BELVO_LINK_IDS");
    const collected: BelvoAccount[] = [];
    const linkFilter = links.length > 0 ? links : [undefined];
    for (const link of linkFilter) {
      const response = await this.get<Paginated<BelvoAccount> | BelvoAccount[]>("/api/accounts/", { link });
      const rows = Array.isArray(response) ? response : (response.results ?? []);
      collected.push(...rows);
    }
    return collected;
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new OpenBankError(
        "Belvo is not configured.",
        "NOT_CONFIGURED",
        "Set BELVO_SECRET_ID, BELVO_SECRET_PASSWORD and optionally BELVO_ENV.",
      );
    }
  }

  private async get<T>(pathname: string, query?: Record<string, string | undefined>): Promise<T> {
    const response = await httpRequest<T>(`${this.baseUrl()}${pathname}`, {
      method: "GET",
      headers: { Authorization: `Basic ${this.basicAuth()}` },
      query,
    });
    return response.data;
  }

  private baseUrl(): string {
    const env = (process.env["BELVO_ENV"] ?? "sandbox").toLowerCase();
    return env === "production" ? BELVO_PRODUCTION_URL : BELVO_SANDBOX_URL;
  }

  private basicAuth(): string {
    const id = process.env["BELVO_SECRET_ID"] ?? "";
    const password = process.env["BELVO_SECRET_PASSWORD"] ?? "";
    return Buffer.from(`${id}:${password}`).toString("base64");
  }
}

function mapCategory(category?: string): AccountType {
  const value = (category ?? "").toUpperCase();
  if (value.includes("CREDIT")) {
    return "credit";
  }
  if (value.includes("SAVING")) {
    return "savings";
  }
  if (value.includes("INVEST")) {
    return "investment";
  }
  return "checking";
}
