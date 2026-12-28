import type { Account, ParsedStatement, Transaction } from "../types.js";
import { isoDate, parseAmount } from "../utils/money.js";

interface CsvProfile {
  id: string;
  headers: string[];
  date: string[];
  amount?: string[];
  debit?: string[];
  credit?: string[];
  description: string[];
  currency?: string[];
  defaultCurrency: string;
}

const PROFILES: CsvProfile[] = [
  {
    id: "revolut",
    headers: ["completed date", "description", "amount", "currency"],
    date: ["completed date", "started date"],
    amount: ["amount"],
    description: ["description", "reference"],
    currency: ["currency"],
    defaultCurrency: "EUR",
  },
  {
    id: "n26",
    headers: ["date", "payee", "amount (eur)"],
    date: ["date"],
    amount: ["amount (eur)", "amount"],
    description: ["payee", "payment reference"],
    defaultCurrency: "EUR",
  },
  {
    id: "wise",
    headers: ["date", "amount", "currency", "description"],
    date: ["date"],
    amount: ["amount"],
    description: ["description", "merchant", "payee name"],
    currency: ["currency"],
    defaultCurrency: "EUR",
  },
  {
    id: "aib",
    headers: ["posted transactions date", "description", "debit amount", "credit amount"],
    date: ["posted transactions date", "transaction date"],
    debit: ["debit amount"],
    credit: ["credit amount"],
    description: ["description"],
    defaultCurrency: "EUR",
  },
  {
    id: "boi",
    headers: ["date", "details", "debit", "credit"],
    date: ["date"],
    debit: ["debit"],
    credit: ["credit"],
    description: ["details"],
    defaultCurrency: "EUR",
  },
  {
    id: "nubank",
    headers: ["data", "valor", "descrição"],
    date: ["data", "date"],
    amount: ["valor", "amount"],
    description: ["descrição", "descricao", "title", "description"],
    defaultCurrency: "BRL",
  },
  {
    id: "nubank-en",
    headers: ["date", "title", "amount"],
    date: ["date"],
    amount: ["amount"],
    description: ["title"],
    defaultCurrency: "BRL",
  },
  {
    id: "itau",
    headers: ["data", "lançamento", "valor"],
    date: ["data"],
    amount: ["valor"],
    description: ["lançamento", "lancamento", "histórico", "historico"],
    defaultCurrency: "BRL",
  },
  {
    id: "bradesco",
    headers: ["data", "histórico", "crédito", "débito"],
    date: ["data"],
    debit: ["débito", "debito"],
    credit: ["crédito", "credito"],
    description: ["histórico", "historico"],
    defaultCurrency: "BRL",
  },
  {
    id: "bb",
    headers: ["data", "histórico", "valor"],
    date: ["data"],
    amount: ["valor"],
    description: ["histórico", "historico"],
    defaultCurrency: "BRL",
  },
  {
    id: "inter",
    headers: ["data lançamento", "descrição", "valor"],
    date: ["data lançamento", "data lancamento", "data"],
    amount: ["valor"],
    description: ["descrição", "descricao"],
    defaultCurrency: "BRL",
  },
  {
    id: "santander",
    headers: ["data", "descrição", "valor"],
    date: ["data", "fecha"],
    amount: ["valor", "importe", "amount"],
    description: ["descrição", "descricao", "concepto", "descripcion"],
    defaultCurrency: "EUR",
  },
  {
    id: "millennium",
    headers: ["data", "descrição", "montante"],
    date: ["data"],
    amount: ["montante"],
    description: ["descrição", "descricao"],
    defaultCurrency: "EUR",
  },
  {
    id: "bbva",
    headers: ["fecha", "concepto", "importe"],
    date: ["fecha"],
    amount: ["importe"],
    description: ["concepto", "movimiento"],
    currency: ["divisa"],
    defaultCurrency: "EUR",
  },
  {
    id: "mercadopago",
    headers: ["release_date", "transaction_type", "transaction_net_amount"],
    date: ["release_date", "date"],
    amount: ["transaction_net_amount", "net_amount"],
    description: ["transaction_type", "description"],
    currency: ["currency"],
    defaultCurrency: "BRL",
  },
];

function detectDelimiter(headerLine: string): string {
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestCount = -1;
  for (const delimiter of candidates) {
    const count = headerLine.split(delimiter).length;
    if (count > bestCount) {
      best = delimiter;
      bestCount = count;
    }
  }
  return best;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += char ?? "";
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(value: string): string {
  return value.replace(/^\uFEFF/, "").trim().toLowerCase();
}

function findColumn(headers: string[], aliases: string[]): number {
  return headers.findIndex((header) => aliases.includes(header));
}

function detectProfile(headers: string[]): CsvProfile | undefined {
  return PROFILES.find((profile) => profile.headers.every((required) => headers.includes(required)));
}

function genericMapping(headers: string[]): CsvProfile {
  const date = headers.find((header) => /date|data|fecha|dt/.test(header)) ?? headers[0] ?? "date";
  const amount = headers.find((header) => /amount|valor|importe|montante|value/.test(header));
  const debit = headers.find((header) => /debit|débito|debito/.test(header));
  const credit = headers.find((header) => /credit|crédito|credito/.test(header));
  const description =
    headers.find((header) => /desc|histor|payee|memo|concepto|title|merchant|narrative/.test(header)) ??
    headers[1] ??
    "description";
  const currency = headers.find((header) => /currency|moeda|divisa|ccy/.test(header));
  const profile: CsvProfile = {
    id: "generic",
    headers: [],
    date: [date],
    description: [description],
    defaultCurrency: "EUR",
  };
  if (amount) {
    profile.amount = [amount];
  }
  if (debit) {
    profile.debit = [debit];
  }
  if (credit) {
    profile.credit = [credit];
  }
  if (currency) {
    profile.currency = [currency];
  }
  return profile;
}

export function parseCsv(content: string, source = "csv", currencyHint?: string): ParsedStatement {
  const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    return emptyStatement(source, currencyHint ?? "EUR");
  }

  let headerIndex = 0;
  while (headerIndex < lines.length && (lines[headerIndex] ?? "").split(/[,;\t|]/).length < 2) {
    headerIndex += 1;
  }
  const headerLine = lines[headerIndex] ?? "";
  const delimiter = detectDelimiter(headerLine);
  const headers = splitCsvLine(headerLine, delimiter).map(normalizeHeader);
  const profile = detectProfile(headers) ?? genericMapping(headers);
  const defaultCurrency = currencyHint ?? profile.defaultCurrency;

  const dateIdx = findColumn(headers, profile.date);
  const amountIdx = profile.amount ? findColumn(headers, profile.amount) : -1;
  const debitIdx = profile.debit ? findColumn(headers, profile.debit) : -1;
  const creditIdx = profile.credit ? findColumn(headers, profile.credit) : -1;
  const descIdx = findColumn(headers, profile.description);
  const currencyIdx = profile.currency ? findColumn(headers, profile.currency) : -1;

  const accountId = `local:csv:${profile.id}`;
  const account: Account = {
    id: accountId,
    provider: "local",
    name: `CSV import (${profile.id})`,
    type: "checking",
    currency: defaultCurrency,
  };

  const transactions: Transaction[] = [];
  for (let i = headerIndex + 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i] ?? "", delimiter);
    const dateRaw = dateIdx >= 0 ? (cells[dateIdx] ?? "") : "";
    if (!dateRaw) {
      continue;
    }
    let amount = 0;
    if (amountIdx >= 0) {
      amount = parseAmount(cells[amountIdx]);
    } else {
      const debit = debitIdx >= 0 ? parseAmount(cells[debitIdx]) : 0;
      const credit = creditIdx >= 0 ? parseAmount(cells[creditIdx]) : 0;
      amount = credit !== 0 ? Math.abs(credit) : -Math.abs(debit);
    }
    const description = descIdx >= 0 ? (cells[descIdx] ?? "CSV transaction") : "CSV transaction";
    const currency = currencyIdx >= 0 && cells[currencyIdx] ? (cells[currencyIdx] ?? defaultCurrency).toUpperCase() : defaultCurrency;
    transactions.push({
      id: `${accountId}-${i}`,
      accountId,
      date: isoDate(dateRaw),
      amount,
      currency,
      description,
      merchant: description,
      category: "uncategorized",
      status: "booked",
    });
  }

  if (transactions[0]) {
    account.currency = transactions[0].currency;
  }

  return { source, format: "csv", accounts: [account], balances: [], transactions };
}

function emptyStatement(source: string, currency: string): ParsedStatement {
  return {
    source,
    format: "csv",
    accounts: [
      {
        id: "local:csv:empty",
        provider: "local",
        name: "Empty CSV",
        type: "checking",
        currency,
      },
    ],
    balances: [],
    transactions: [],
  };
}
