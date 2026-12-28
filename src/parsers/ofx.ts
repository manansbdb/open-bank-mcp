import type { Account, Balance, ParsedStatement, Transaction } from "../types.js";
import { isoDate, parseAmount } from "../utils/money.js";
import { maskAccountNumber, maskIban } from "../utils/redact.js";

function tagValue(block: string, tag: string): string | undefined {
  const xml = new RegExp(`<${tag}>([^<]*)</${tag}>`, "i").exec(block);
  if (xml?.[1]) {
    return xml[1].trim();
  }
  const sgml = new RegExp(`<${tag}>([^\\r\\n<]*)`, "i").exec(block);
  return sgml?.[1]?.trim();
}

function splitBlocks(content: string, tag: string): string[] {
  const regex = new RegExp(`<${tag}>([\\s\\S]*?)(?:</${tag}>|(?=<${tag}>)|$)`, "gi");
  const blocks: string[] = [];
  let match = regex.exec(content);
  while (match) {
    blocks.push(match[1] ?? "");
    match = regex.exec(content);
  }
  return blocks;
}

export function parseOfx(content: string, source = "ofx"): ParsedStatement {
  const currency = tagValue(content, "CURDEF") ?? "EUR";
  const bankId = tagValue(content, "BANKID");
  const acctId = tagValue(content, "ACCTID") ?? "unknown";
  const acctTypeRaw = (tagValue(content, "ACCTTYPE") ?? "CHECKING").toUpperCase();
  const accountId = `local:${acctId}`;
  const looksLikeIban = /^[A-Z]{2}\d{2}/i.test(acctId.replace(/\s+/g, ""));

  const account: Account = {
    id: accountId,
    provider: "local",
    name: bankId ? `Account ${maskAccountNumber(acctId) ?? acctId}` : "Imported OFX account",
    type: acctTypeRaw.includes("SAVING") ? "savings" : acctTypeRaw.includes("CREDIT") ? "credit" : "checking",
    currency,
    institution: bankId,
  };
  if (looksLikeIban) {
    const masked = maskIban(acctId);
    if (masked) {
      account.ibanMasked = masked;
    }
  } else {
    const masked = maskAccountNumber(acctId);
    if (masked) {
      account.accountNumberMasked = masked;
    }
  }

  const ledger = tagValue(content, "BALAMT");
  const ledgerDate = tagValue(content, "DTASOF") ?? tagValue(content, "DTEND");
  const balances: Balance[] = [];
  if (ledger) {
    balances.push({
      accountId,
      currency,
      current: parseAmount(ledger),
      asOf: ledgerDate ? isoDate(ledgerDate) : new Date().toISOString().slice(0, 10),
    });
  }

  const transactions: Transaction[] = splitBlocks(content, "STMTTRN").map((block, index) => {
    const fitId = tagValue(block, "FITID") ?? `${accountId}-${index}`;
    const amount = parseAmount(tagValue(block, "TRNAMT"));
    const date = isoDate(tagValue(block, "DTPOSTED") ?? tagValue(block, "DTUSER") ?? "");
    const name = tagValue(block, "NAME") ?? tagValue(block, "PAYEE") ?? "";
    const memo = tagValue(block, "MEMO") ?? "";
    const description = [name, memo].filter((part) => part.length > 0).join(" — ") || "OFX transaction";
    const tx: Transaction = {
      id: fitId,
      accountId,
      date,
      amount,
      currency,
      description,
      category: "uncategorized",
      status: "booked",
    };
    if (name) {
      tx.merchant = name;
    }
    return tx;
  });

  return {
    source,
    format: content.includes("OFXHEADER:100") || content.includes("<OFX>") && !content.includes("<?xml") ? "ofx" : "qfx",
    accounts: [account],
    balances,
    transactions,
  };
}
