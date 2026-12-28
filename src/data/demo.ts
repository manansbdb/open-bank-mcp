import type { Account, Balance, Transaction } from "../types.js";
import { addDays } from "../utils/money.js";

const ANCHOR = "2026-11-01";

function tx(
  id: string,
  accountId: string,
  date: string,
  amount: number,
  currency: string,
  description: string,
  merchant: string,
): Transaction {
  return {
    id,
    accountId,
    date,
    amount,
    currency,
    description,
    merchant,
    category: "uncategorized",
    status: "booked",
  };
}

export const DEMO_ACCOUNTS: Account[] = [
  {
    id: "demo-eur-checking",
    provider: "local",
    name: "Demo EUR Checking",
    type: "checking",
    currency: "EUR",
    country: "PT",
    institution: "Demo Bank Europe",
    ibanMasked: "PT50****1234",
  },
  {
    id: "demo-brl-checking",
    provider: "local",
    name: "Demo BRL Conta Corrente",
    type: "checking",
    currency: "BRL",
    country: "BR",
    institution: "Demo Banco Brasil",
    accountNumberMasked: "****8899",
  },
  {
    id: "demo-gbp-current",
    provider: "local",
    name: "Demo GBP Current",
    type: "checking",
    currency: "GBP",
    country: "GB",
    institution: "Demo Bank UK",
    ibanMasked: "GB29****5678",
  },
];

export const DEMO_BALANCES: Balance[] = [
  { accountId: "demo-eur-checking", currency: "EUR", current: 2840.55, available: 2840.55, asOf: "2026-12-20" },
  { accountId: "demo-brl-checking", currency: "BRL", current: 6120.4, available: 6120.4, asOf: "2026-12-20" },
  { accountId: "demo-gbp-current", currency: "GBP", current: 1510.2, available: 1510.2, asOf: "2026-12-20" },
];

function monthlySeries(
  prefix: string,
  accountId: string,
  currency: string,
  amount: number,
  description: string,
  merchant: string,
  day: number,
  months: number,
  startMonthOffset: number,
): Transaction[] {
  const items: Transaction[] = [];
  for (let i = 0; i < months; i += 1) {
    const monthIndex = startMonthOffset + i;
    const date = new Date(Date.UTC(2026, 5 + monthIndex, day));
    items.push(
      tx(
        `${prefix}-${i + 1}`,
        accountId,
        date.toISOString().slice(0, 10),
        amount,
        currency,
        description,
        merchant,
      ),
    );
  }
  return items;
}

export function buildDemoTransactions(): Transaction[] {
  const items: Transaction[] = [
    ...monthlySeries("eur-salary", "demo-eur-checking", "EUR", 3200, "Salary ACME Europe", "ACME Europe", 28, 7, 0),
    ...monthlySeries("eur-rent", "demo-eur-checking", "EUR", -950, "Renda apartamento Lisboa", "Senhorio Lisboa", 2, 7, 0),
    ...monthlySeries("eur-netflix", "demo-eur-checking", "EUR", -13.99, "Netflix subscription", "Netflix", 8, 6, 0),
    ...monthlySeries("eur-netflix-up", "demo-eur-checking", "EUR", -15.99, "Netflix subscription", "Netflix", 8, 1, 6),
    ...monthlySeries("eur-edp", "demo-eur-checking", "EUR", -62.4, "EDP energia", "EDP", 12, 7, 0),
    ...monthlySeries("brl-salary", "demo-brl-checking", "BRL", 8500, "Salário Empresa BR", "Empresa BR", 5, 7, 0),
    ...monthlySeries("brl-rent", "demo-brl-checking", "BRL", -2200, "Aluguel apartamento", "Aluguel", 10, 7, 0),
    ...monthlySeries("brl-spotify", "demo-brl-checking", "BRL", -21.9, "Spotify assinatura", "Spotify", 15, 7, 0),
    ...monthlySeries("gbp-salary", "demo-gbp-current", "GBP", 2800, "Payroll UK Ltd", "UK Ltd", 25, 7, 0),
    ...monthlySeries("gbp-rent", "demo-gbp-current", "GBP", -1100, "Rent London flat", "Landlord", 1, 7, 0),
    ...monthlySeries("gbp-tfl", "demo-gbp-current", "GBP", -8.4, "TfL travel", "TfL", 18, 7, 0),
  ];

  items.push(
    tx("eur-groc-1", "demo-eur-checking", addDays(ANCHOR, 3), -54.2, "EUR", "Continente supermercado", "Continente"),
    tx("eur-groc-2", "demo-eur-checking", addDays(ANCHOR, 18), -47.8, "EUR", "Lidl groceries", "Lidl"),
    tx("eur-groc-3", "demo-eur-checking", "2026-12-04", -61.1, "EUR", "Pingo Doce", "Pingo Doce"),
    tx("eur-groc-spike", "demo-eur-checking", "2026-12-12", -180.0, "EUR", "Continente monthly shop", "Continente"),
    tx("eur-dine-1", "demo-eur-checking", "2026-12-06", -32.5, "EUR", "Restaurante Time Out", "Time Out"),
    tx("eur-uber-1", "demo-eur-checking", "2026-12-07", -11.2, "EUR", "Uber trip", "Uber"),
    tx("eur-amazon", "demo-eur-checking", "2026-12-09", -39.99, "EUR", "Amazon order", "Amazon"),
    tx("eur-fee", "demo-eur-checking", "2026-12-01", -4.5, "EUR", "Account fee / tarifa", "Demo Bank Europe"),
    tx("brl-groc-1", "demo-brl-checking", "2026-12-03", -210.4, "BRL", "Pão de Açúcar supermercado", "Pão de Açúcar"),
    tx("brl-ifood", "demo-brl-checking", "2026-12-08", -48.9, "BRL", "iFood restaurante", "iFood"),
    tx("brl-uber", "demo-brl-checking", "2026-12-11", -22.5, "BRL", "Uber viagem", "Uber"),
    tx("brl-pix", "demo-brl-checking", "2026-12-14", -150, "BRL", "PIX transferencia", "PIX"),
    tx("gbp-tesco", "demo-gbp-current", "2026-12-05", -42.3, "GBP", "Tesco groceries", "Tesco"),
    tx("gbp-costa", "demo-gbp-current", "2026-12-10", -6.8, "GBP", "Costa Cafe", "Costa"),
    tx("gbp-netflix", "demo-gbp-current", "2026-12-08", -10.99, "GBP", "Netflix subscription", "Netflix"),
  );

  return items.sort((a, b) => a.date.localeCompare(b.date));
}

export const DEMO_TRANSACTIONS = buildDemoTransactions();
