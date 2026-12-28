import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CATEGORIES } from "../data/categories.js";
import { DEMO_ACCOUNTS, DEMO_BALANCES, DEMO_TRANSACTIONS } from "../data/demo.js";
import { ALL_COUNTRIES } from "../data/regions.js";
import { listProviderInfo } from "../providers/registry.js";
import { summarizeCashflow } from "../services/analytics.js";
import { categorizeAll } from "../services/categorizer.js";

export function registerResources(server: McpServer): void {
  server.registerResource(
    "countries",
    "openbank://countries",
    {
      title: "Supported countries",
      description: "All supported European and South American countries with currencies and rails.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify({ total: ALL_COUNTRIES.length, countries: ALL_COUNTRIES }, null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    "providers",
    "openbank://providers",
    {
      title: "Banking providers",
      description: "Read-only provider catalogue and configuration status.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify({ providers: listProviderInfo() }, null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    "categories",
    "openbank://categories",
    {
      title: "Spending categories",
      description: "Canonical personal-finance categories used by the auto-categorizer.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify({ categories: CATEGORIES }, null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    "demo-summary",
    "openbank://demo/summary",
    {
      title: "Demo dataset summary",
      description: "Multi-currency demo accounts (EUR, BRL, GBP) and a cashflow snapshot.",
      mimeType: "application/json",
    },
    async (uri) => {
      const transactions = categorizeAll(DEMO_TRANSACTIONS);
      const summary = summarizeCashflow(transactions, "2026-12-01", "2026-12-31");
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(
              {
                accounts: DEMO_ACCOUNTS,
                balances: DEMO_BALANCES,
                transaction_count: transactions.length,
                december_2026: summary,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );
}
