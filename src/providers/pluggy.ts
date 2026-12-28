import { PLUGGY_BASE_URL } from "../constants.js";
import { categorizeAll, loadCustomRules } from "../services/categorizer.js";
import type { Account, AccountType, Balance, Transaction } from "../types.js";
import { OpenBankError } from "../utils/errors.js";
import { httpRequest } from "../utils/http.js";
import { isoDate } from "../utils/money.js";
import { splitCsvEnv } from "../utils/paths.js";
import { maskAccountNumber } from "../utils/redact.js";
import { filterTransactions } from "./local.js";
import type { BankProvider, TransactionQuery } from "./types.js";

interface AuthResponse {
  apiKey: string;
}

interface ItemListResponse {
  results?: Array<{ id: string }>;
  next?: string | null;
}

interface AccountsResponse {
  results?: PluggyAccount[];
}

interface PluggyAccount {
  id: string;
  type?: string;
  subtype?: string;
  name?: string;
  marketingName?: string;
  balance?: number;
  currencyCode?: string;
  number?: string;
  itemId?: string;
}

interface TransactionsResponse {
  results?: PluggyTx[];
  next?: string | null;
}

interface PluggyTx {
  id: string;
  description?: string;
  descriptionRaw?: string;
  amount?: number;
  date?: string;
  currencyCode?: string;
  category?: string;
  merchant?: { name?: string };
  status?: string;
}

export class PluggyProvider implements BankProvider {
  readonly id = "pluggy";
  readonly name = "Pluggy Open Finance";
  private apiKey: string | undefined;
  private apiKeyExpiresAt = 0;

  isConfigured(): boolean {
    return Boolean(process.env["PLUGGY_CLIENT_ID"] && process.env["PLUGGY_CLIENT_SECRET"]);
  }

  async listAccounts(): Promise<Account[]> {
    this.assertConfigured();
    const itemIds = await this.resolveItemIds();
    const accounts: Account[] = [];
    for (const itemId of itemIds) {
      const response = await this.get<AccountsResponse>("/accounts", { itemId });
      for (const item of response.results ?? []) {
        const account: Account = {
          id: item.id,
          provider: this.id,
          name: item.marketingName ?? item.name ?? "Pluggy account",
          type: mapAccountType(item.type, item.subtype),
          currency: item.currencyCode ?? "BRL",
          country: "BR",
        };
        const masked = maskAccountNumber(item.number);
        if (masked) {
          account.accountNumberMasked = masked;
        }
        accounts.push(account);
      }
    }
    return accounts;
  }

  async getBalances(accountId?: string): Promise<Balance[]> {
    const accounts = accountId
      ? [await this.get<PluggyAccount>(`/accounts/${accountId}`)]
      : await this.rawAccounts();
    return accounts.map((account) => ({
      accountId: account.id,
      currency: account.currencyCode ?? "BRL",
      current: account.balance ?? 0,
      asOf: new Date().toISOString().slice(0, 10),
    }));
  }

  async listTransactions(query: TransactionQuery = {}): Promise<Transaction[]> {
    const accountIds = query.accountId ? [query.accountId] : (await this.listAccounts()).map((account) => account.id);
    const rules = await loadCustomRules();
    const collected: Transaction[] = [];
    for (const accountId of accountIds) {
      let after: string | undefined;
      do {
        const response = await this.get<TransactionsResponse>("/v2/transactions", {
          accountId,
          dateFrom: query.from,
          dateTo: query.to,
          after,
        });
        for (const item of response.results ?? []) {
          const tx: Transaction = {
            id: item.id,
            accountId,
            date: isoDate(item.date ?? ""),
            amount: item.amount ?? 0,
            currency: item.currencyCode ?? "BRL",
            description: item.description ?? item.descriptionRaw ?? "Transaction",
            category: "uncategorized",
            status: item.status === "PENDING" ? "pending" : "booked",
          };
          if (item.merchant?.name) {
            tx.merchant = item.merchant.name;
          }
          collected.push(tx);
        }
        after = extractAfter(response.next);
      } while (after);
    }
    return filterTransactions(categorizeAll(collected, rules), query);
  }

  private async rawAccounts(): Promise<PluggyAccount[]> {
    const itemIds = await this.resolveItemIds();
    const accounts: PluggyAccount[] = [];
    for (const itemId of itemIds) {
      const response = await this.get<AccountsResponse>("/accounts", { itemId });
      accounts.push(...(response.results ?? []));
    }
    return accounts;
  }

  private async resolveItemIds(): Promise<string[]> {
    const explicit = splitCsvEnv("PLUGGY_ITEM_IDS");
    if (explicit.length > 0) {
      return explicit;
    }
    try {
      const listed = await this.get<ItemListResponse>("/v2/items");
      return (listed.results ?? []).map((item) => item.id);
    } catch {
      throw new OpenBankError(
        "Pluggy item listing is unavailable.",
        "MISSING_ITEM",
        "Set PLUGGY_ITEM_IDS to the Item IDs created in Pluggy Connect. This server never creates or updates Items.",
      );
    }
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new OpenBankError(
        "Pluggy is not configured.",
        "NOT_CONFIGURED",
        "Set PLUGGY_CLIENT_ID and PLUGGY_CLIENT_SECRET.",
      );
    }
  }

  private async get<T>(pathname: string, query?: Record<string, string | undefined>): Promise<T> {
    const apiKey = await this.getApiKey();
    const response = await httpRequest<T>(`${PLUGGY_BASE_URL}${pathname}`, {
      method: "GET",
      headers: { "X-API-KEY": apiKey },
      query,
    });
    return response.data;
  }

  private async getApiKey(): Promise<string> {
    this.assertConfigured();
    if (this.apiKey && Date.now() < this.apiKeyExpiresAt) {
      return this.apiKey;
    }
    const response = await httpRequest<AuthResponse>(`${PLUGGY_BASE_URL}/auth`, {
      method: "POST",
      body: {
        clientId: process.env["PLUGGY_CLIENT_ID"],
        clientSecret: process.env["PLUGGY_CLIENT_SECRET"],
      },
    });
    this.apiKey = response.data.apiKey;
    this.apiKeyExpiresAt = Date.now() + 90 * 60 * 1000;
    return this.apiKey;
  }
}

function mapAccountType(type?: string, subtype?: string): AccountType {
  const value = `${type ?? ""} ${subtype ?? ""}`.toUpperCase();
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

function extractAfter(next: string | null | undefined): string | undefined {
  if (!next) {
    return undefined;
  }
  const params = new URLSearchParams(next.startsWith("?") ? next.slice(1) : next);
  return params.get("after") ?? undefined;
}
