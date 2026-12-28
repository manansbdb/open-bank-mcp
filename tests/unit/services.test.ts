import { describe, expect, it } from "vitest";
import { DEMO_TRANSACTIONS } from "../../src/data/demo.js";
import { checkBudgets, defaultBudgets, detectAnomalies, summarizeCashflow } from "../../src/services/analytics.js";
import { categorizeAll, categorizeText } from "../../src/services/categorizer.js";
import { detectRecurring, upcomingBills } from "../../src/services/recurring.js";

describe("categorizer, recurring and analytics", () => {
  it("categorises bilingual merchant keywords", () => {
    expect(categorizeText("Continente supermercado")).toBe("groceries");
    expect(categorizeText("Aluguel apartamento")).toBe("housing");
    expect(categorizeText("Netflix subscription")).toBe("subscriptions");
    expect(categorizeText("Salário Empresa BR")).toBe("income");
    expect(categorizeText("PIX transferencia")).toBe("transfers");
    expect(categorizeText("Account fee / tarifa")).toBe("bank_fees");
  });

  it("detects monthly recurring bills and Netflix price change", () => {
    const series = detectRecurring(categorizeAll(DEMO_TRANSACTIONS));
    const netflix = series.find((item) => item.merchant === "Netflix" && item.currency === "EUR");
    expect(netflix).toBeDefined();
    expect(netflix?.cadence).toBe("monthly");
    expect(netflix?.priceChanged).toBe(true);
    expect(netflix?.lastAmount).toBe(15.99);
    const rent = series.find((item) => item.merchant === "Senhorio Lisboa");
    expect(rent?.cadence).toBe("monthly");
  });

  it("projects upcoming bills inside a 30-day window", () => {
    const series = detectRecurring(categorizeAll(DEMO_TRANSACTIONS));
    const upcoming = upcomingBills(series, "2026-12-01", 30);
    expect(upcoming.length).toBeGreaterThan(0);
  });

  it("computes multi-currency cashflow and grocery spike", () => {
    const txs = categorizeAll(DEMO_TRANSACTIONS);
    const summary = summarizeCashflow(txs, "2026-12-01", "2026-12-31");
    const eur = summary.currencies.find((row) => row.currency === "EUR");
    expect(eur).toBeDefined();
    expect((eur?.income ?? 0) > 0).toBe(true);
    expect((eur?.expenses ?? 0) > 0).toBe(true);
    const anomalies = detectAnomalies(txs, "2026-12-01", "2026-12-31");
    expect(anomalies.some((item) => item.category === "groceries" && item.currency === "EUR")).toBe(true);
  });

  it("tracks demo budgets for December 2026", () => {
    const statuses = checkBudgets(categorizeAll(DEMO_TRANSACTIONS), defaultBudgets(), "2026-12");
    const groceries = statuses.find((item) => item.category === "groceries" && item.currency === "EUR");
    expect(groceries).toBeDefined();
    expect((groceries?.spent ?? 0) > 0).toBe(true);
  });
});
