import { XMLParser } from "fast-xml-parser";
import type { Account, Balance, ParsedStatement, Transaction } from "../types.js";
import { isoDate, parseAmount } from "../utils/money.js";
import { maskIban } from "../utils/redact.js";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  trimValues: true,
});

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function textOf(value: unknown): string | undefined {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (value && typeof value === "object" && "#text" in value) {
    const inner = (value as { "#text": unknown })["#text"];
    return inner === undefined ? undefined : String(inner);
  }
  return undefined;
}

function nested(obj: unknown, path: string[]): unknown {
  let current: unknown = obj;
  for (const key of path) {
    if (!current || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

export function parseCamt053(content: string, source = "camt053"): ParsedStatement {
  const doc = parser.parse(content) as Record<string, unknown>;
  const statements = asArray(nested(doc, ["Document", "BkToCstmrStmt", "Stmt"]) as Record<string, unknown> | Record<string, unknown>[] | undefined);

  const accounts: Account[] = [];
  const balances: Balance[] = [];
  const transactions: Transaction[] = [];

  for (const stmt of statements) {
    const iban = textOf(nested(stmt, ["Acct", "Id", "IBAN"])) ?? textOf(nested(stmt, ["Acct", "Id", "Othr", "Id"])) ?? "unknown";
    const currency = textOf(nested(stmt, ["Acct", "Ccy"])) ?? "EUR";
    const name = textOf(nested(stmt, ["Acct", "Nm"])) ?? textOf(nested(stmt, ["Acct", "Ownr", "Nm"])) ?? "CAMT.053 account";
    const accountId = `local:${iban}`;
    const account: Account = {
      id: accountId,
      provider: "local",
      name,
      type: "checking",
      currency,
    };
    const masked = maskIban(iban);
    if (masked) {
      account.ibanMasked = masked;
    }
    accounts.push(account);

    for (const bal of asArray(stmt["Bal"] as Record<string, unknown> | Record<string, unknown>[] | undefined)) {
      const amtNode = bal["Amt"];
      const amount = parseAmount(textOf(amtNode));
      const ccy = (amtNode && typeof amtNode === "object" ? textOf((amtNode as Record<string, unknown>)["@_Ccy"]) : undefined) ?? currency;
      const cdtDbt = textOf(bal["CdtDbtInd"]);
      const signed = cdtDbt === "DBIT" ? -Math.abs(amount) : amount;
      const dateNode = nested(bal, ["Dt", "Dt"]) ?? nested(bal, ["Dt", "DtTm"]);
      balances.push({
        accountId,
        currency: ccy,
        current: signed,
        asOf: isoDate(textOf(dateNode) ?? new Date().toISOString().slice(0, 10)),
      });
    }

    asArray(stmt["Ntry"] as Record<string, unknown> | Record<string, unknown>[] | undefined).forEach((entry, index) => {
      const amtNode = entry["Amt"];
      const amountAbs = parseAmount(textOf(amtNode));
      const ccy = (amtNode && typeof amtNode === "object" ? textOf((amtNode as Record<string, unknown>)["@_Ccy"]) : undefined) ?? currency;
      const cdtDbt = textOf(entry["CdtDbtInd"]) ?? "DBIT";
      const amount = cdtDbt === "DBIT" ? -Math.abs(amountAbs) : Math.abs(amountAbs);
      const date = isoDate(
        textOf(nested(entry, ["BookgDt", "Dt"])) ??
          textOf(nested(entry, ["ValDt", "Dt"])) ??
          textOf(nested(entry, ["BookgDt", "DtTm"])) ??
          "",
      );
      const unstructured =
        textOf(nested(entry, ["NtryDtls", "TxDtls", "RmtInf", "Ustrd"])) ??
        textOf(nested(entry, ["AddtlNtryInf"])) ??
        textOf(nested(entry, ["NtryDtls", "TxDtls", "RltdPties", "Cdtr", "Nm"])) ??
        textOf(nested(entry, ["NtryDtls", "TxDtls", "RltdPties", "Dbtr", "Nm"])) ??
        "CAMT.053 entry";
      const merchant =
        textOf(nested(entry, ["NtryDtls", "TxDtls", "RltdPties", "Cdtr", "Nm"])) ??
        textOf(nested(entry, ["NtryDtls", "TxDtls", "RltdPties", "Dbtr", "Nm"]));
      const id = textOf(entry["NtryRef"]) ?? textOf(nested(entry, ["AcctSvcrRef"])) ?? `${accountId}-${index}`;
      const tx: Transaction = {
        id,
        accountId,
        date,
        amount,
        currency: ccy,
        description: unstructured,
        category: "uncategorized",
        status: textOf(entry["Sts"]) === "PDNG" ? "pending" : "booked",
      };
      if (merchant) {
        tx.merchant = merchant;
      }
      transactions.push(tx);
    });
  }

  return { source, format: "camt053", accounts, balances, transactions };
}
