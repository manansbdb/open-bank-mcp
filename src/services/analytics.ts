import { readFile } from "node:fs/promises";
import type {
  BudgetDefinition,
  BudgetStatus,
  CashflowSummary,
  CategoryId,
  CurrencyCashflow,
  SpendingAnomaly,
  Transaction,
} from "../types.js";
import { OpenBankError } from "../utils/errors.js";
import { addDays, daysBetween, roundMoney } from "../utils/money.js";

export function summarizeCashflow(transactions: Transaction[], from: string, to: string): CashflowSummary {
  const inRange = transactions.filter((tx) => tx.date >= from && tx.date <= to);
  const byCurrency = new Map<string, Transaction[]>();
  for (const tx of inRange) {
    const list = byCurrency.get(tx.currency) ?? [];
    list.push(tx);
    byCurrency.set(tx.currency, list);
  }

  const currencies: CurrencyCashflow[] = [];
  for (const [currency, list] of byCurrency) {
    let income = 0;
    let expenses = 0;
    const byCategory: Record<string, number> = {};
    for (const tx of list) {
      if (tx.category === "transfers") {
        continue;
      }
      if (tx.amount > 0) {
        income += tx.amount;
      } else {
        expenses += Math.abs(tx.amount);
        byCategory[tx.category] = roundMoney((byCategory[tx.category] ?? 0) + Math.abs(tx.amount));
      }
    }
    const net = roundMoney(income - expenses);
    currencies.push({
      currency,
      income: roundMoney(income),
      expenses: roundMoney(expenses),
      net,
      savingsRate: income > 0 ? roundMoney(net / income) : 0,
      byCategory,
    });
  }

  return {
    from,
    to,
    currencies: currencies.sort((a, b) => a.currency.localeCompare(b.currency)),
    anomalies: detectAnomalies(transactions, from, to),
  };
}

export function detectAnomalies(transactions: Transaction[], from: string, to: string): SpendingAnomaly[] {
  const periodDays = Math.max(daysBetween(from, to), 1);
  const baselineFrom = addDays(from, -periodDays);
  const baselineTo = addDays(from, -1);
  const current = spendByCategory(transactions, from, to);
  const baseline = spendByCategory(transactions, baselineFrom, baselineTo);
  const anomalies: SpendingAnomaly[] = [];

  for (const [key, currentSpend] of current) {
    const [currency, category] = key.split("|") as [string, CategoryId];
    const baselineSpend = baseline.get(key) ?? 0;
    if (baselineSpend <= 0) {
      continue;
    }
    const ratio = currentSpend / baselineSpend;
    if (ratio >= 1.5 && currentSpend - baselineSpend >= 20) {
      anomalies.push({
        currency,
        category,
        currentSpend: roundMoney(currentSpend),
        baselineSpend: roundMoney(baselineSpend),
        ratio: roundMoney(ratio),
        message: `${category} spending in ${currency} is ${roundMoney(ratio)}x the previous period.`,
      });
    }
  }
  return anomalies;
}

function spendByCategory(transactions: Transaction[], from: string, to: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.date < from || tx.date > to || tx.amount >= 0 || tx.category === "transfers") {
      continue;
    }
    const key = `${tx.currency}|${tx.category}`;
    map.set(key, (map.get(key) ?? 0) + Math.abs(tx.amount));
  }
  return map;
}

export async function loadBudgets(budgetsPath?: string): Promise<BudgetDefinition[]> {
  const path = budgetsPath ?? process.env["OPEN_BANK_BUDGETS_PATH"];
  if (!path) {
    return [];
  }
  try {
    const raw = await readFile(path, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new OpenBankError("Budgets file must be a JSON array.", "INVALID_BUDGETS", "Use [{ \"category\": \"groceries\", \"currency\": \"EUR\", \"monthlyLimit\": 400 }].");
    }
    const budgets: BudgetDefinition[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") {
        continue;
      }
      const record = item as { category?: unknown; currency?: unknown; monthlyLimit?: unknown };
      if (typeof record.category !== "string" || typeof record.currency !== "string" || typeof record.monthlyLimit !== "number") {
        continue;
      }
      budgets.push({
        category: record.category as CategoryId,
        currency: record.currency.toUpperCase(),
        monthlyLimit: record.monthlyLimit,
      });
    }
    return budgets;
  } catch (error) {
    if (error instanceof OpenBankError) {
      throw error;
    }
    throw new OpenBankError(
      "Unable to read budgets file.",
      "INVALID_BUDGETS",
      "Check OPEN_BANK_BUDGETS_PATH points to a readable JSON file.",
    );
  }
}

export function checkBudgets(transactions: Transaction[], budgets: BudgetDefinition[], month: string): BudgetStatus[] {
  const from = `${month}-01`;
  const to = `${month}-31`;
  return budgets.map((budget) => {
    const spent = transactions
      .filter(
        (tx) =>
          tx.date >= from &&
          tx.date <= to &&
          tx.currency === budget.currency &&
          tx.category === budget.category &&
          tx.amount < 0,
      )
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    const remaining = roundMoney(budget.monthlyLimit - spent);
    const utilization = budget.monthlyLimit > 0 ? roundMoney(spent / budget.monthlyLimit) : 0;
    let status: BudgetStatus["status"] = "ok";
    if (utilization >= 1) {
      status = "exceeded";
    } else if (utilization >= 0.8) {
      status = "warning";
    }
    return {
      category: budget.category,
      currency: budget.currency,
      monthlyLimit: budget.monthlyLimit,
      spent: roundMoney(spent),
      remaining,
      utilization,
      status,
    };
  });
}

export function defaultBudgets(): BudgetDefinition[] {
  return [
    { category: "groceries", currency: "EUR", monthlyLimit: 400 },
    { category: "dining", currency: "EUR", monthlyLimit: 150 },
    { category: "subscriptions", currency: "EUR", monthlyLimit: 50 },
    { category: "groceries", currency: "BRL", monthlyLimit: 1200 },
    { category: "transport", currency: "GBP", monthlyLimit: 120 },
  ];
}
