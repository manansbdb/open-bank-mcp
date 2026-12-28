import { mkdtemp, cp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import { createServer } from "../../src/server.js";

async function connectClient(): Promise<{ client: Client; close: () => Promise<void> }> {
  const server = createServer();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-client", version: "1.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

describe("MCP tools in demo and local modes", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("lists tools and calls demo-mode finance tools", async () => {
    process.env["OPEN_BANK_DEMO"] = "true";
    process.env["OPEN_BANK_PROVIDER"] = "local";
    const { client, close } = await connectClient();
    try {
      const tools = await client.listTools();
      const names = tools.tools.map((tool) => tool.name).sort();
      expect(names).toEqual(
        [
          "openbank_check_budgets",
          "openbank_detect_recurring",
          "openbank_export_report",
          "openbank_get_balances",
          "openbank_get_cashflow_summary",
          "openbank_import_statement",
          "openbank_list_accounts",
          "openbank_list_providers",
          "openbank_list_supported_countries",
          "openbank_search_transactions",
        ].sort(),
      );

      const countries = await client.callTool({
        name: "openbank_list_supported_countries",
        arguments: { region: "all", limit: 50, offset: 0 },
      });
      const countryData = countries.structuredContent as { total: number };
      expect(countryData.total).toBe(44);

      const accounts = await client.callTool({
        name: "openbank_list_accounts",
        arguments: { provider: "local", limit: 20, offset: 0 },
      });
      const accountData = accounts.structuredContent as { total: number; items: Array<{ currency: string }> };
      expect(accountData.total).toBeGreaterThanOrEqual(3);
      expect(accountData.items.map((item) => item.currency).sort()).toEqual(["BRL", "EUR", "GBP"]);

      const cashflow = await client.callTool({
        name: "openbank_get_cashflow_summary",
        arguments: { provider: "local", from: "2026-12-01", to: "2026-12-31" },
      });
      const cashflowData = cashflow.structuredContent as { currencies: unknown[] };
      expect(cashflowData.currencies.length).toBeGreaterThan(0);

      const recurring = await client.callTool({
        name: "openbank_detect_recurring",
        arguments: { provider: "local", horizon_days: 30, limit: 20, offset: 0 },
      });
      const recurringData = recurring.structuredContent as { total: number };
      expect(recurringData.total).toBeGreaterThan(0);

      const resources = await client.listResources();
      expect(resources.resources.some((resource) => resource.uri === "openbank://countries")).toBe(true);
      expect(resources.resources.some((resource) => resource.uri === "openbank://demo/summary")).toBe(true);
    } finally {
      await close();
    }
  });

  it("imports a local OFX statement and searches transactions", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "openbank-"));
    await cp(path.join(process.cwd(), "tests/fixtures"), dir, { recursive: true });
    process.env["OPEN_BANK_DEMO"] = "false";
    process.env["OPEN_BANK_DATA_DIR"] = dir;
    process.env["OPEN_BANK_PROVIDER"] = "local";

    const { client, close } = await connectClient();
    try {
      const imported = await client.callTool({
        name: "openbank_import_statement",
        arguments: { path: path.join(dir, "sample.ofx") },
      });
      const importedData = imported.structuredContent as { transactions: number; format: string };
      expect(importedData.transactions).toBe(2);

      const search = await client.callTool({
        name: "openbank_search_transactions",
        arguments: { provider: "local", query: "Continente", limit: 10, offset: 0 },
      });
      const searchData = search.structuredContent as { total: number; items: Array<{ description: string }> };
      expect(searchData.total).toBeGreaterThan(0);
      expect(searchData.items[0]?.description.toLowerCase()).toContain("continente");
    } finally {
      await close();
    }
  });
});
