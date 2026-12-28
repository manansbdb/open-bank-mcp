import { GOCARDLESS_BASE_URL } from "../constants.js";
import { categorizeAll, loadCustomRules } from "../services/categorizer.js";
import type { Account, Balance, Transaction } from "../types.js";
import { OpenBankError } from "../utils/errors.js";
import { httpRequest } from "../utils/http.js";
import { isoDate, parseAmount } from "../utils/money.js";
import { splitCsvEnv } from "../utils/paths.js";
import { maskIban } from "../utils/redact.js";
import { filterTransactions } from "./local.js";
import type { BankProvider, TransactionQuery } from "./types.js";

interface TokenNewResponse {
  refresh: string;
  refresh_expires: number;
}

interface TokenRefreshResponse {
  access: string;
  access_expires: number;
}

interface Requisition {
  id: string;
  accounts?: string[];
  institution_id?: string;
}

interface AccountMeta {
  id: string;
  iban?: string;
  institution_id?: string;
  owner_name?: string;
}

interface AccountDetailsResponse {
  account?: {
    iban?: string;
    currency?: string;
    name?: string;
    ownerName?: string;
    cashAccountType?: string;
  };
}

interface BalancesResponse {
  balances?: Array<{
    balanceAmount?: { amount?: string; currency?: string };
    balanceType?: string;
    referenceDate?: string;
  }>;
}

interface TransactionsResponse {
  transactions?: {
    booked?: GoCardlessTx[];
    pending?: GoCardlessTx[];
  };
}

interface GoCardlessTx {
  transactionId?: string;
  internalTransactionId?: string;
  bookingDate?: string;
  valueDate?: string;
  transactionAmount?: { amount?: string; currency?: string };
  creditorName?: string;
  debtorName?: string;
  remittanceInformationUnstructured?: string;
}

export class GoCardlessProvider implements BankProvider {
  readonly id = "gocardless";
  readonly name = "GoCardless Bank Account Data (PSD2)";
  private refreshToken: string | undefined;
  private accessToken: string | undefined;
  private accessExpiresAt = 0;

  isConfigured(): boolean {
    return Boolean(process.env["GOCARDLESS_SECRET_ID"] && process.env["GOCARDLESS_SECRET_KEY"]);
  }

  async listInstitutions(country: string): Promise<Array<{ id: string; name: string; bic?: string; countries: string[] }>> {
    const response = await this.get<Array<{ id: string; name: string; bic?: string; countries?: string[] }>>("/institutions/", {
      country: country.toLowerCase(),
    });
    return response.map((item) => ({
      id: item.id,
      name: item.name,
      bic: item.bic,
      countries: item.countries ?? [country.toUpperCase()],
    }));
  }

  async listAccounts(): Promise<Account[]> {
    this.assertConfigured();
    const accountIds = await this.resolveAccountIds();
    const accounts: Account[] = [];
    for (const accountId of accountIds) {
      const meta = await this.get<AccountMeta>(`/accounts/${accountId}/`);
      const details = await this.get<AccountDetailsResponse>(`/accounts/${accountId}/details/`);
      const iban = details.account?.iban ?? meta.iban;
      const account: Account = {
        id: accountId,
        provider: this.id,
        name: details.account?.name ?? details.account?.ownerName ?? meta.owner_name ?? "GoCardless account",
        type: "checking",
        currency: details.account?.currency ?? "EUR",
        institution: meta.institution_id,
      };
      const masked = maskIban(iban);
      if (masked) {
        account.ibanMasked = masked;
      }
      accounts.push(account);
    }
    return accounts;
  }

  async getBalances(accountId?: string): Promise<Balance[]> {
    const ids = accountId ? [accountId] : (await this.listAccounts()).map((account) => account.id);
    const balances: Balance[] = [];
    for (const id of ids) {
      const response = await this.get<BalancesResponse>(`/accounts/${id}/balances/`);
      const preferred =
        response.balances?.find((item) => item.balanceType === "closingBooked" || item.balanceType === "interimAvailable") ??
        response.balances?.[0];
      if (!preferred?.balanceAmount) {
        continue;
      }
      balances.push({
        accountId: id,
        currency: preferred.balanceAmount.currency ?? "EUR",
        current: parseAmount(preferred.balanceAmount.amount),
        asOf: isoDate(preferred.referenceDate ?? new Date().toISOString()),
      });
    }
    return balances;
  }

  async listTransactions(query: TransactionQuery = {}): Promise<Transaction[]> {
    const ids = query.accountId ? [query.accountId] : (await this.listAccounts()).map((account) => account.id);
    const rules = await loadCustomRules();
    const collected: Transaction[] = [];
    for (const id of ids) {
      const response = await this.get<TransactionsResponse>(`/accounts/${id}/transactions/`, {
        date_from: query.from,
        date_to: query.to,
      });
      for (const item of response.transactions?.booked ?? []) {
        collected.push(mapTx(id, item, "booked", collected.length));
      }
      for (const item of response.transactions?.pending ?? []) {
        collected.push(mapTx(id, item, "pending", collected.length));
      }
    }
    return filterTransactions(categorizeAll(collected, rules), query);
  }

  private async resolveAccountIds(): Promise<string[]> {
    const explicit = splitCsvEnv("GOCARDLESS_ACCOUNT_IDS");
    if (explicit.length > 0) {
      return explicit;
    }
    const requisitionIds = splitCsvEnv("GOCARDLESS_REQUISITION_IDS");
    if (requisitionIds.length > 0) {
      const ids: string[] = [];
      for (const requisitionId of requisitionIds) {
        const requisition = await this.get<Requisition>(`/requisitions/${requisitionId}/`);
        ids.push(...(requisition.accounts ?? []));
      }
      return ids;
    }
    const listed = await this.get<{ results?: Requisition[] } | Requisition[]>("/requisitions/");
    const requisitions = Array.isArray(listed) ? listed : (listed.results ?? []);
    return requisitions.flatMap((item) => item.accounts ?? []);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new OpenBankError(
        "GoCardless is not configured.",
        "NOT_CONFIGURED",
        "Set GOCARDLESS_SECRET_ID and GOCARDLESS_SECRET_KEY.",
      );
    }
  }

  private async get<T>(pathname: string, query?: Record<string, string | undefined>): Promise<T> {
    const token = await this.getAccessToken();
    const response = await httpRequest<T>(`${GOCARDLESS_BASE_URL}${pathname}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      query,
    });
    return response.data;
  }

  private async getAccessToken(): Promise<string> {
    this.assertConfigured();
    const now = Date.now();
    if (this.accessToken && now < this.accessExpiresAt - 30_000) {
      return this.accessToken;
    }
    if (!this.refreshToken) {
      const created = await httpRequest<TokenNewResponse>(`${GOCARDLESS_BASE_URL}/token/new/`, {
        method: "POST",
        body: {
          secret_id: process.env["GOCARDLESS_SECRET_ID"],
          secret_key: process.env["GOCARDLESS_SECRET_KEY"],
        },
      });
      this.refreshToken = created.data.refresh;
    }
    const refreshed = await httpRequest<TokenRefreshResponse>(`${GOCARDLESS_BASE_URL}/token/refresh/`, {
      method: "POST",
      body: { refresh: this.refreshToken },
    });
    this.accessToken = refreshed.data.access;
    this.accessExpiresAt = now + refreshed.data.access_expires * 1000;
    return this.accessToken;
  }
}

function mapTx(accountId: string, item: GoCardlessTx, status: "booked" | "pending", index: number): Transaction {
  const amount = parseAmount(item.transactionAmount?.amount);
  const description = item.remittanceInformationUnstructured ?? item.creditorName ?? item.debtorName ?? "Transaction";
  const tx: Transaction = {
    id: item.transactionId ?? item.internalTransactionId ?? `${accountId}-${index}`,
    accountId,
    date: isoDate(item.bookingDate ?? item.valueDate ?? ""),
    amount,
    currency: item.transactionAmount?.currency ?? "EUR",
    description,
    category: "uncategorized",
    status,
  };
  const merchant = item.creditorName ?? item.debtorName;
  if (merchant) {
    tx.merchant = merchant;
  }
  return tx;
}
