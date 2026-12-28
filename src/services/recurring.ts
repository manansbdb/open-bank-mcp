import type { RecurringCadence, RecurringSeries, Transaction } from "../types.js";
import { addDays, daysBetween, roundMoney } from "../utils/money.js";

function normalizeMerchant(tx: Transaction): string {
  const raw = (tx.merchant ?? tx.description).toLowerCase();
  return raw.replace(/[0-9#*]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 48);
}

function detectCadence(intervals: number[]): RecurringCadence | undefined {
  if (intervals.length === 0) {
    return undefined;
  }
  const avg = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
  if (avg >= 5 && avg <= 9) {
    return "weekly";
  }
  if (avg >= 12 && avg <= 16) {
    return "biweekly";
  }
  if (avg >= 26 && avg <= 35) {
    return "monthly";
  }
  if (avg >= 350 && avg <= 380) {
    return "annual";
  }
  return undefined;
}

function cadenceDays(cadence: RecurringCadence): number {
  switch (cadence) {
    case "weekly":
      return 7;
    case "biweekly":
      return 14;
    case "monthly":
      return 30;
    case "annual":
      return 365;
    default: {
      const exhaustive: never = cadence;
      return exhaustive;
    }
  }
}

export function detectRecurring(transactions: Transaction[]): RecurringSeries[] {
  const debits = transactions.filter((tx) => tx.amount < 0 && tx.status === "booked");
  const groups = new Map<string, Transaction[]>();
  for (const tx of debits) {
    const key = `${tx.accountId}|${tx.currency}|${normalizeMerchant(tx)}`;
    const list = groups.get(key) ?? [];
    list.push(tx);
    groups.set(key, list);
  }

  const series: RecurringSeries[] = [];
  for (const [key, list] of groups) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    if (sorted.length < 3) {
      continue;
    }
    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const current = sorted[i];
      if (prev && current) {
        intervals.push(daysBetween(prev.date, current.date));
      }
    }
    const cadence = detectCadence(intervals);
    if (!cadence) {
      continue;
    }
    const amounts = sorted.map((tx) => Math.abs(tx.amount));
    const averageAmount = roundMoney(amounts.reduce((sum, value) => sum + value, 0) / amounts.length);
    const last = sorted[sorted.length - 1];
    const previous = sorted[sorted.length - 2];
    if (!last) {
      continue;
    }
    const lastAmount = Math.abs(last.amount);
    const previousAmount = previous ? Math.abs(previous.amount) : lastAmount;
    const priceChanged = previous !== undefined && Math.abs(lastAmount - previousAmount) / Math.max(previousAmount, 0.01) >= 0.05;
    const item: RecurringSeries = {
      id: key,
      accountId: last.accountId,
      merchant: last.merchant ?? last.description,
      category: last.category,
      currency: last.currency,
      cadence,
      averageAmount,
      lastAmount: roundMoney(lastAmount),
      lastDate: last.date,
      nextExpectedDate: addDays(last.date, cadenceDays(cadence)),
      occurrences: sorted.length,
      priceChanged,
    };
    if (priceChanged) {
      item.previousAmount = roundMoney(previousAmount);
    }
    series.push(item);
  }

  return series.sort((a, b) => a.nextExpectedDate.localeCompare(b.nextExpectedDate));
}

export function upcomingBills(series: RecurringSeries[], from: string, days: number): RecurringSeries[] {
  const until = addDays(from, days);
  return series.filter((item) => item.nextExpectedDate >= from && item.nextExpectedDate <= until);
}
