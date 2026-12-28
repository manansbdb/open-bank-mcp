import { readFile } from "node:fs/promises";
import { ENABLE_BANKING_BASE_URL } from "../constants.js";
import { categorizeAll, loadCustomRules } from "../services/categorizer.js";
import type { Account, Balance, Transaction } from "../types.js";
import { OpenBankError } from "../utils/errors.js";
import { httpRequest } from "../utils/http.js";
import { signRs256Jwt } from "../utils/jwt.js";
import { isoDate, parseAmount } from "../utils/money.js";
import { splitCsvEnv } from "../utils/paths.js";
import { maskIban } from "../utils/redact.js";
import { filterTransactions } from "./local.js";
import type { BankProvider, TransactionQuery } from "./types.js";

interface SessionResponse {
  accounts?: string[];
  accounts_data?: Array<{ uid?: string }>;
  aspsp?: { name?: string; country?: string };
}

interface AccountDetails {
  uid?: string;
  name?: string;
  currency?: string;
  cash_account_type?: string;
  account_id?: { iban?: string };
  product?: string;
}

interface BalancesResponse {
  balances?: Array<{
    balance_amount?: { amount?: string; currency?: string };
    balance_type?: string;
    last_change_date_time?: string;
  }>;
}

interface TransactionsResponse {
  transactions?: Array<{
    entry_reference?: string;
    transaction_id?: string;
    booking_date?: string;
    value_date?: string;
    credit_debit_indicator?: string;
    transaction_amount?: { amount?: string; currency?: string };
    remittance_information?: string[] | string;
    creditor?: { name?: string };
    debtor?: { name?: string };
    status?: string;
  }>;
  continuation_key?: string;
}

export class EnableBankingProvider implements BankProvider {
  readonly id = "enable-banking";
  readonly name = "Enable Banking (PSD2)";

  isConfigured(): boolean {
    return Boolean(process.env["ENABLE_BANKING_APP_ID"] && process.env["ENABLE_BANKING_PRIVATE_KEY_PATH"]);
  }

  async listAccounts(): Promise<Account[]> {
    this.assertConfigured();
    const sessionIds = splitCsvEnv("ENABLE_BANKING_SESSION_IDS");
    if (sessionIds.length === 0) {
      throw new OpenBankError(
        "ENABLE_BANKING_SESSION_IDS is required to list accounts.",
        "MISSING_SESSION",
        "Authorise a bank session in Enable Banking, then set ENABLE_BANKING_SESSION_IDS. This server never starts new consents or payments.",
      );
    }
    const accounts: Account[] = [];
    for (const sessionId of sessionIds) {
      const session = await this.get<SessionResponse>(`/sessions/${sessionId}`);
      const ids = session.accounts ?? session.accounts_data?.map((item) => item.uid).filter((id): id is string => Boolean(id)) ?? [];
      for (const accountId of ids) {
        const details = await this.get<AccountDetails>(`/accounts/${accountId}/details`);
        const iban = details.account_id?.iban;
        const account: Account = {
          id: accountId,
          provider: this.id,
          name: details.name ?? details.product ?? "Enable Banking account",
          type: "checking",
          currency: details.currency ?? "EUR",
          institution: session.aspsp?.name,
        };
        if (session.aspsp?.country) {
          account.country = session.aspsp.country;
        }
        const masked = maskIban(iban);
        if (masked) {
          account.ibanMasked = masked;
        }
        accounts.push(account);
      }
    }
    return accounts;
  }

  async getBalances(accountId?: string): Promise<Balance[]> {
    const accounts = accountId ? [{ id: accountId, currency: "EUR" }] : await this.listAccounts();
    const balances: Balance[] = [];
    for (const account of accounts) {
      const response = await this.get<BalancesResponse>(`/accounts/${account.id}/balances`);
      const preferred =
        response.balances?.find((item) => item.balance_type === "CLBD" || item.balance_type === "ITAV") ??
        response.balances?.[0];
      if (!preferred?.balance_amount) {
        continue;
      }
      balances.push({
        accountId: account.id,
        currency: preferred.balance_amount.currency ?? account.currency,
        current: parseAmount(preferred.balance_amount.amount),
        asOf: isoDate(preferred.last_change_date_time ?? new Date().toISOString()),
      });
    }
    return balances;
  }

  async listTransactions(query: TransactionQuery = {}): Promise<Transaction[]> {
    const accounts = query.accountId ? [{ id: query.accountId, currency: "EUR" }] : await this.listAccounts();
    const rules = await loadCustomRules();
    const collected: Transaction[] = [];
    for (const account of accounts) {
      let continuation: string | undefined;
      do {
        const response = await this.get<TransactionsResponse>(`/accounts/${account.id}/transactions`, {
          date_from: query.from,
          date_to: query.to,
          continuation_key: continuation,
        });
        for (const item of response.transactions ?? []) {
          const amountAbs = parseAmount(item.transaction_amount?.amount);
          const debit = (item.credit_debit_indicator ?? "DBIT") === "DBIT";
          const description = Array.isArray(item.remittance_information)
            ? item.remittance_information.join(" ")
            : (item.remittance_information ?? item.creditor?.name ?? item.debtor?.name ?? "Transaction");
          const tx: Transaction = {
            id: item.entry_reference ?? item.transaction_id ?? `${account.id}-${collected.length}`,
            accountId: account.id,
            date: isoDate(item.booking_date ?? item.value_date ?? ""),
            amount: debit ? -Math.abs(amountAbs) : Math.abs(amountAbs),
            currency: item.transaction_amount?.currency ?? account.currency,
            description,
            category: "uncategorized",
            status: item.status === "PDNG" ? "pending" : "booked",
          };
          const merchant = item.creditor?.name ?? item.debtor?.name;
          if (merchant) {
            tx.merchant = merchant;
          }
          collected.push(tx);
        }
        continuation = response.continuation_key;
      } while (continuation);
    }
    return filterTransactions(categorizeAll(collected, rules), query);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new OpenBankError(
        "Enable Banking is not configured.",
        "NOT_CONFIGURED",
        "Set ENABLE_BANKING_APP_ID and ENABLE_BANKING_PRIVATE_KEY_PATH.",
      );
    }
  }

  private async get<T>(pathname: string, query?: Record<string, string | undefined>): Promise<T> {
    const token = await this.jwt();
    const response = await httpRequest<T>(`${ENABLE_BANKING_BASE_URL}${pathname}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      query,
    });
    return response.data;
  }

  private async jwt(): Promise<string> {
    const appId = process.env["ENABLE_BANKING_APP_ID"];
    const keyPath = process.env["ENABLE_BANKING_PRIVATE_KEY_PATH"];
    if (!appId || !keyPath) {
      throw new OpenBankError("Enable Banking credentials missing.", "NOT_CONFIGURED");
    }
    const pem = await readFile(keyPath, "utf8");
    const now = Math.floor(Date.now() / 1000);
    return signRs256Jwt(
      pem,
      {
        iss: "enablebanking.com",
        aud: "api.enablebanking.com",
        iat: now,
        exp: now + 3600,
      },
      appId,
    );
  }
}
