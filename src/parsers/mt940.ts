import type { Account, Balance, ParsedStatement, Transaction } from "../types.js";
import { isoDate, parseAmount } from "../utils/money.js";
import { maskAccountNumber, maskIban } from "../utils/redact.js";

interface Mt940Block {
  tag: string;
  value: string;
}

function tokenize(content: string): Mt940Block[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: Mt940Block[] = [];
  for (const line of lines) {
    const match = /^:(\d{2}[A-Z]?):(.*)$/.exec(line);
    if (match) {
      blocks.push({ tag: match[1] ?? "", value: match[2] ?? "" });
    } else if (blocks.length > 0 && line.trim().length > 0 && !line.startsWith("-")) {
      const last = blocks[blocks.length - 1];
      if (last) {
        last.value += ` ${line.trim()}`;
      }
    }
  }
  return blocks;
}

function parseBalanceField(value: string): { date: string; currency: string; amount: number } {
  const mark = value.slice(0, 1);
  const date = isoDate(value.slice(1, 7));
  const currency = value.slice(7, 10);
  const amount = parseAmount(value.slice(10));
  return { date, currency, amount: mark === "D" ? -Math.abs(amount) : Math.abs(amount) };
}

export function parseMt940(content: string, source = "mt940"): ParsedStatement {
  const blocks = tokenize(content);
  const accountField = blocks.find((block) => block.tag === "25")?.value ?? "unknown";
  const opening = blocks.find((block) => block.tag === "60F" || block.tag === "60M");
  const closing = [...blocks].reverse().find((block) => block.tag === "62F" || block.tag === "62M");
  const currency = opening ? parseBalanceField(opening.value).currency : "EUR";
  const accountId = `local:${accountField}`;
  const looksLikeIban = /^[A-Z]{2}\d{2}/i.test(accountField.replace(/\s+/g, ""));

  const account: Account = {
    id: accountId,
    provider: "local",
    name: "MT940 account",
    type: "checking",
    currency,
  };
  if (looksLikeIban) {
    const masked = maskIban(accountField);
    if (masked) {
      account.ibanMasked = masked;
    }
  } else {
    const masked = maskAccountNumber(accountField);
    if (masked) {
      account.accountNumberMasked = masked;
    }
  }

  const balances: Balance[] = [];
  if (closing) {
    const parsed = parseBalanceField(closing.value);
    balances.push({
      accountId,
      currency: parsed.currency,
      current: parsed.amount,
      asOf: parsed.date,
    });
  }

  const transactions: Transaction[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (!block || block.tag !== "61") {
      continue;
    }
    const value = block.value;
    const valueDate = isoDate(value.slice(0, 6));
    const afterValueDate = value.slice(6);
    const entryDate = /^\d{4}[A-Z]/.test(afterValueDate) ? afterValueDate.slice(0, 4) : "";
    const afterDates = entryDate ? afterValueDate.slice(4) : afterValueDate;
    const markMatch = /^(RC|RD|C|D)/.exec(afterDates);
    const dc = markMatch?.[1] ?? "D";
    const amountMatch = /[0-9]+,[0-9]{0,2}|[0-9]+\.[0-9]{0,2}|[0-9]+/.exec(afterDates.slice(dc.length));
    const amountAbs = parseAmount(amountMatch?.[0] ?? "0");
    const debit = dc === "D" || dc === "RC";
    const info = blocks[i + 1]?.tag === "86" ? (blocks[i + 1]?.value ?? "") : value;
    transactions.push({
      id: `${accountId}-${transactions.length + 1}`,
      accountId,
      date: valueDate,
      amount: debit ? -Math.abs(amountAbs) : Math.abs(amountAbs),
      currency,
      description: info.replace(/\s+/g, " ").trim() || "MT940 transaction",
      category: "uncategorized",
      status: "booked",
    });
  }

  return { source, format: "mt940", accounts: [account], balances, transactions };
}
