import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CATEGORIES } from "../data/categories.js";
import { listCountries } from "../data/regions.js";
import { parseStatementFile } from "../parsers/detect.js";
import { getProvider, listProviderInfo } from "../providers/registry.js";
import { checkBudgets, defaultBudgets, loadBudgets, summarizeCashflow } from "../services/analytics.js";
import { categorizeAll, loadCustomRules } from "../services/categorizer.js";
import { detectRecurring, upcomingBills } from "../services/recurring.js";
import { saveImportedStatement } from "../services/store.js";
import type { StatementFormat } from "../types.js";
import { OpenBankError } from "../utils/errors.js";
import { paginate } from "../utils/pagination.js";
import { resolveSafePath } from "../utils/paths.js";
import { toolError, toolSuccess } from "../utils/response.js";
import { todayIso } from "../utils/money.js";

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
} as const;

const paginationInput = {
  limit: z.number().int().min(1).max(100).default(20).describe("Maximum number of items to return (1-100)."),
  offset: z.number().int().min(0).default(0).describe("Number of items to skip for pagination."),
};

const providerInput = z
  .enum(["local", "enable-banking", "gocardless", "pluggy", "belvo"])
  .optional()
  .describe("Data provider. Defaults to OPEN_BANK_PROVIDER or local.");

export function registerTools(server: McpServer): void {
  server.registerTool(
    "openbank_list_supported_countries",
    {
      title: "List supported countries",
      description:
        "List every supported European and South American country with ISO currencies and banking rails.\n\nUse when: you need coverage, currency or which live provider can reach a country.\nDo NOT use when: you already know the country code and need account data (use openbank_list_accounts).",
      inputSchema: z
        .object({
          region: z.enum(["europe", "south_america", "all"]).default("all").describe("Filter by region."),
          ...paginationInput,
        })
        .strict(),
      outputSchema: z.object({
        total: z.number(),
        count: z.number(),
        offset: z.number(),
        limit: z.number(),
        has_more: z.boolean(),
        next_offset: z.number().optional(),
        items: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: { ...READ_ONLY, openWorldHint: false },
    },
    async ({ region, limit, offset }) => {
      try {
        const countries = listCountries(region === "all" ? undefined : region);
        return toolSuccess(paginate(countries, limit, offset) as unknown as Record<string, unknown>);
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_list_providers",
    {
      title: "List banking providers",
      description:
        "List pluggable read-only providers and whether BYOK credentials are configured.\n\nUse when: choosing between local files, Enable Banking, GoCardless, Pluggy or Belvo.\nDo NOT use when: you need the actual account list (use openbank_list_accounts).",
      inputSchema: z
        .object({
          ...paginationInput,
        })
        .strict(),
      outputSchema: z.object({
        total: z.number(),
        count: z.number(),
        offset: z.number(),
        limit: z.number(),
        has_more: z.boolean(),
        next_offset: z.number().optional(),
        items: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: { ...READ_ONLY, openWorldHint: false },
    },
    async ({ limit, offset }) => {
      try {
        return toolSuccess(paginate(listProviderInfo(), limit, offset) as unknown as Record<string, unknown>);
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_list_accounts",
    {
      title: "List accounts",
      description:
        "List normalised bank accounts from the selected read-only provider. IBANs are masked.\n\nUse when: you need account IDs, currencies or institutions before fetching balances or transactions.\nDo NOT use when: you need transaction history (use openbank_search_transactions).",
      inputSchema: z
        .object({
          provider: providerInput,
          ...paginationInput,
        })
        .strict(),
      outputSchema: z.object({
        provider: z.string(),
        total: z.number(),
        count: z.number(),
        offset: z.number(),
        limit: z.number(),
        has_more: z.boolean(),
        next_offset: z.number().optional(),
        items: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    async ({ provider, limit, offset }) => {
      try {
        const selected = getProvider(provider);
        const accounts = await selected.listAccounts();
        return toolSuccess({
          provider: selected.id,
          ...(paginate(accounts, limit, offset) as unknown as Record<string, unknown>),
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_get_balances",
    {
      title: "Get balances",
      description:
        "Fetch current balances for one account or all accounts from a read-only provider.\n\nUse when: you need available or booked balances.\nDo NOT use when: you need spending analysis (use openbank_get_cashflow_summary).",
      inputSchema: z
        .object({
          provider: providerInput,
          account_id: z.string().min(1).max(200).optional().describe("Optional account ID. Omit to return all balances."),
          ...paginationInput,
        })
        .strict(),
      outputSchema: z.object({
        provider: z.string(),
        total: z.number(),
        count: z.number(),
        offset: z.number(),
        limit: z.number(),
        has_more: z.boolean(),
        next_offset: z.number().optional(),
        items: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    async ({ provider, account_id, limit, offset }) => {
      try {
        const selected = getProvider(provider);
        const balances = await selected.getBalances(account_id);
        return toolSuccess({
          provider: selected.id,
          ...(paginate(balances, limit, offset) as unknown as Record<string, unknown>),
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_search_transactions",
    {
      title: "Search transactions",
      description:
        "Search and filter normalised transactions with auto-categorisation.\n\nUse when: you need spending history, a merchant search, or a date-bounded extract.\nDo NOT use when: you need recurring bill detection (use openbank_detect_recurring).",
      inputSchema: z
        .object({
          provider: providerInput,
          account_id: z.string().min(1).max(200).optional().describe("Optional account ID filter."),
          query: z.string().min(1).max(200).optional().describe("Case-insensitive search in description or merchant."),
          from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Inclusive start date YYYY-MM-DD."),
          to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Inclusive end date YYYY-MM-DD."),
          category: z
            .enum([
              "groceries",
              "housing",
              "utilities",
              "transport",
              "dining",
              "subscriptions",
              "health",
              "income",
              "transfers",
              "taxes",
              "shopping",
              "entertainment",
              "bank_fees",
              "uncategorized",
            ])
            .optional()
            .describe("Optional category filter."),
          min_amount: z.number().optional().describe("Minimum signed amount."),
          max_amount: z.number().optional().describe("Maximum signed amount."),
          ...paginationInput,
        })
        .strict(),
      outputSchema: z.object({
        provider: z.string(),
        total: z.number(),
        count: z.number(),
        offset: z.number(),
        limit: z.number(),
        has_more: z.boolean(),
        next_offset: z.number().optional(),
        items: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    async ({ provider, account_id, query, from, to, category, min_amount, max_amount, limit, offset }) => {
      try {
        const selected = getProvider(provider);
        const transactions = await selected.listTransactions({
          accountId: account_id,
          query,
          from,
          to,
          category,
          minAmount: min_amount,
          maxAmount: max_amount,
        });
        return toolSuccess({
          provider: selected.id,
          ...(paginate(transactions, limit, offset) as unknown as Record<string, unknown>),
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_import_statement",
    {
      title: "Import a local statement",
      description:
        "Parse a local OFX/QFX, CAMT.053, MT940/STA or CSV statement and store it in the local read-only cache. Does not contact a bank.\n\nUse when: the user exported a statement file and wants it available to the other tools.\nDo NOT use when: live provider credentials are already configured and you only need to list accounts.",
      inputSchema: z
        .object({
          path: z.string().min(1).max(500).describe("Filesystem path to the statement file."),
          format: z.enum(["ofx", "qfx", "camt053", "mt940", "csv"]).optional().describe("Optional format override. Auto-detected when omitted."),
        })
        .strict(),
      outputSchema: z.object({
        source: z.string(),
        format: z.string(),
        accounts: z.number(),
        balances: z.number(),
        transactions: z.number(),
      }),
      annotations: { ...READ_ONLY, openWorldHint: false },
    },
    async ({ path: filePath, format }) => {
      try {
        const allowedRoot = process.env["OPEN_BANK_DATA_DIR"];
        const resolved = allowedRoot ? resolveSafePath(filePath, allowedRoot) : resolveSafePath(filePath);
        const parsed = await parseStatementFile(resolved, format as StatementFormat | undefined);
        const rules = await loadCustomRules();
        parsed.transactions = categorizeAll(parsed.transactions, rules);
        await saveImportedStatement(parsed);
        return toolSuccess({
          source: parsed.source,
          format: parsed.format,
          accounts: parsed.accounts.length,
          balances: parsed.balances.length,
          transactions: parsed.transactions.length,
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_get_cashflow_summary",
    {
      title: "Get cashflow summary",
      description:
        "Compute income vs expenses, net savings, savings rate, category breakdown per currency, and spending spikes.\n\nUse when: you need a monthly or custom-period personal finance overview.\nDo NOT use when: you only need raw transactions (use openbank_search_transactions).",
      inputSchema: z
        .object({
          provider: providerInput,
          from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Inclusive start date YYYY-MM-DD."),
          to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Inclusive end date YYYY-MM-DD."),
          account_id: z.string().min(1).max(200).optional().describe("Optional account ID filter."),
        })
        .strict(),
      outputSchema: z.object({
        from: z.string(),
        to: z.string(),
        currencies: z.array(z.record(z.string(), z.unknown())),
        anomalies: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    async ({ provider, from, to, account_id }) => {
      try {
        if (from > to) {
          throw new OpenBankError("from must be on or before to.", "INVALID_RANGE", "Swap the dates and retry.");
        }
        const selected = getProvider(provider);
        const transactions = await selected.listTransactions({ accountId: account_id });
        const summary = summarizeCashflow(transactions, from, to);
        return toolSuccess(summary as unknown as Record<string, unknown>);
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_detect_recurring",
    {
      title: "Detect recurring bills",
      description:
        "Detect weekly, biweekly, monthly and annual recurring debits, flag price changes, and project upcoming bills.\n\nUse when: you need subscriptions, rent or utility forecasts for the next 7-30 days.\nDo NOT use when: you need a one-off merchant search (use openbank_search_transactions).",
      inputSchema: z
        .object({
          provider: providerInput,
          account_id: z.string().min(1).max(200).optional().describe("Optional account ID filter."),
          horizon_days: z.number().int().min(7).max(30).default(30).describe("Upcoming bill window in days (7-30)."),
          ...paginationInput,
        })
        .strict(),
      outputSchema: z.object({
        provider: z.string(),
        upcoming: z.array(z.record(z.string(), z.unknown())),
        total: z.number(),
        count: z.number(),
        offset: z.number(),
        limit: z.number(),
        has_more: z.boolean(),
        next_offset: z.number().optional(),
        items: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    async ({ provider, account_id, horizon_days, limit, offset }) => {
      try {
        const selected = getProvider(provider);
        const transactions = await selected.listTransactions({ accountId: account_id });
        const series = detectRecurring(transactions);
        const upcoming = upcomingBills(series, todayIso(), horizon_days);
        return toolSuccess({
          provider: selected.id,
          upcoming,
          ...(paginate(series, limit, offset) as unknown as Record<string, unknown>),
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_check_budgets",
    {
      title: "Check budgets",
      description:
        "Compare categorised spending against monthly budgets from OPEN_BANK_BUDGETS_PATH or built-in demo defaults.\n\nUse when: you need remaining budget, utilisation and exceeded categories.\nDo NOT use when: you need full cashflow including income (use openbank_get_cashflow_summary).",
      inputSchema: z
        .object({
          provider: providerInput,
          month: z.string().regex(/^\d{4}-\d{2}$/).describe("Budget month in YYYY-MM."),
          account_id: z.string().min(1).max(200).optional().describe("Optional account ID filter."),
          ...paginationInput,
        })
        .strict(),
      outputSchema: z.object({
        month: z.string(),
        total: z.number(),
        count: z.number(),
        offset: z.number(),
        limit: z.number(),
        has_more: z.boolean(),
        next_offset: z.number().optional(),
        items: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    async ({ provider, month, account_id, limit, offset }) => {
      try {
        const selected = getProvider(provider);
        const transactions = await selected.listTransactions({ accountId: account_id });
        const loaded = await loadBudgets();
        const budgets = loaded.length > 0 ? loaded : defaultBudgets();
        const statuses = checkBudgets(transactions, budgets, month);
        return toolSuccess({
          month,
          ...(paginate(statuses, limit, offset) as unknown as Record<string, unknown>),
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.registerTool(
    "openbank_export_report",
    {
      title: "Export finance report",
      description:
        "Build a read-only JSON or Markdown report with accounts, balances, cashflow, recurring bills and budget status.\n\nUse when: you need a snapshot to share or archive locally.\nDo NOT use when: you need a single filtered transaction list (use openbank_search_transactions).",
      inputSchema: z
        .object({
          provider: providerInput,
          from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Inclusive start date YYYY-MM-DD."),
          to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Inclusive end date YYYY-MM-DD."),
          format: z.enum(["json", "markdown"]).default("json").describe("Report format."),
        })
        .strict(),
      outputSchema: z.object({
        format: z.string(),
        report: z.unknown(),
      }),
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    async ({ provider, from, to, format }) => {
      try {
        const selected = getProvider(provider);
        const [accounts, balances, transactions] = await Promise.all([
          selected.listAccounts(),
          selected.getBalances(),
          selected.listTransactions({ from, to }),
        ]);
        const cashflow = summarizeCashflow(await selected.listTransactions(), from, to);
        const recurring = detectRecurring(await selected.listTransactions());
        const loaded = await loadBudgets();
        const budgets = checkBudgets(await selected.listTransactions(), loaded.length > 0 ? loaded : defaultBudgets(), from.slice(0, 7));
        const report = {
          generated_at: new Date().toISOString(),
          provider: selected.id,
          period: { from, to },
          accounts,
          balances,
          transaction_count: transactions.length,
          cashflow,
          recurring,
          budgets,
          categories: CATEGORIES,
        };
        if (format === "markdown") {
          const markdown = renderMarkdown(report);
          return toolSuccess({ format, report: markdown });
        }
        return toolSuccess({ format, report });
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function renderMarkdown(report: {
  provider: string;
  period: { from: string; to: string };
  accounts: Array<{ name: string; currency: string }>;
  cashflow: { currencies: Array<{ currency: string; income: number; expenses: number; net: number; savingsRate: number }> };
  recurring: Array<{ merchant: string; cadence: string; lastAmount: number; currency: string; nextExpectedDate: string }>;
}): string {
  const lines = [
    `# Open Bank report (${report.provider})`,
    "",
    `Period: ${report.period.from} → ${report.period.to}`,
    "",
    "## Accounts",
    ...report.accounts.map((account) => `- ${account.name} (${account.currency})`),
    "",
    "## Cashflow",
    ...report.cashflow.currencies.map(
      (row) => `- ${row.currency}: income ${row.income}, expenses ${row.expenses}, net ${row.net}, savings rate ${row.savingsRate}`,
    ),
    "",
    "## Recurring",
    ...report.recurring.map(
      (row) => `- ${row.merchant}: ${row.cadence} ${row.lastAmount} ${row.currency}, next ${row.nextExpectedDate}`,
    ),
  ];
  return lines.join("\n");
}
