import { readFile } from "node:fs/promises";
import type { CategoryId, Transaction } from "../types.js";
import { OpenBankError } from "../utils/errors.js";

export interface CategoryRule {
  category: CategoryId;
  patterns: string[];
}

const BUILTIN_RULES: CategoryRule[] = [
  { category: "groceries", patterns: ["tesco", "lidl", "aldi", "continente", "pingo doce", "carrefour", "mercadona", "sainsbury", "asda", "waitrose", "rewe", "edeka", "intermarche", "auchan", "extra mercado", "pao de acucar", "pão de açúcar", "assai", "atacadao", "supermercado", "grocery", "whole foods"] },
  { category: "housing", patterns: ["rent", "renda", "aluguel", "alquiler", "mortgage", "hipoteca", "landlord", "senhorio", "condominio", "condomínio"] },
  { category: "utilities", patterns: ["edp", "galp", "iberdrola", "endesa", "enel", "edf", "eon", "vattenfall", "thames water", "utility", "electric", "energia", "água", "agua", "gas bill", "vodafone", "meo", "nos ", "orange", "telefonica", "vivo", "claro", "tim ", "oi fibra"] },
  { category: "transport", patterns: ["uber", "bolt", "free now", "cabify", "99app", "metro", "carris", "cp comboios", "trainline", "shell", "bp ", "galp energia", "repsol", "fuel", "gasolina", "combustivel", "combustível", "parking", "via verde"] },
  { category: "dining", patterns: ["restaurant", "restaurante", "cafe", "café", "starbucks", "mcdonald", "burger", "pizza", "ifood", "uber eats", "deliveroo", "glovo", "just eat", "padaria", "bakery"] },
  { category: "subscriptions", patterns: ["netflix", "spotify", "disney", "youtube premium", "amazon prime", "icloud", "google one", "openai", "chatgpt", "adobe", "microsoft 365", "apple.com/bill", "hbo", "prime video", "deezer"] },
  { category: "health", patterns: ["pharmacy", "farmacia", "farmácia", "hospital", "clinic", "clinica", "insurance", "seguro", "multicare", "medis", "unimed", "amil", "sns"] },
  { category: "income", patterns: ["salary", "salario", "salário", "payroll", "ordenado", "vencimento", "wage", "income", "rendimento"] },
  { category: "transfers", patterns: ["transfer", "transferencia", "transferência", "pix", "ted", "sepa", "revolut top", "wise transfer", "mb way"] },
  { category: "taxes", patterns: ["irs", "iva", "vat", "tax", "imposto", "receita federal", "hmrc", "financas", "finanças", "darf", "gps inss"] },
  { category: "shopping", patterns: ["amazon", "ikea", "zara", "h&m", "fnac", "worten", "magazine luiza", "mercado livre", "aliexpress", "shop", "loja"] },
  { category: "entertainment", patterns: ["cinema", "theatre", "theater", "steam", "playstation", "xbox", "ticket", "ingresso", "concert"] },
  { category: "bank_fees", patterns: ["fee", "tarifa", "comissao", "comissão", "commission", "juros", "interest charge", "overdraft", "anuidade", "iof"] },
];

const VALID_CATEGORIES = new Set<CategoryId>([
  "groceries",
  "housing",
  "utilities",
  "transport",
  "dining",
  "subscriptions",
  "health",
  "income",
  "transfers",
  "taxes",
  "shopping",
  "entertainment",
  "bank_fees",
  "uncategorized",
]);

export async function loadCustomRules(rulesPath?: string): Promise<CategoryRule[]> {
  const path = rulesPath ?? process.env["OPEN_BANK_RULES_PATH"];
  if (!path) {
    return [];
  }
  try {
    const raw = await readFile(path, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new OpenBankError("Custom rules file must be a JSON array.", "INVALID_RULES", "Use [{ \"category\": \"groceries\", \"patterns\": [\"...\"] }].");
    }
    const rules: CategoryRule[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") {
        continue;
      }
      const record = item as { category?: unknown; patterns?: unknown };
      if (typeof record.category !== "string" || !VALID_CATEGORIES.has(record.category as CategoryId)) {
        continue;
      }
      if (!Array.isArray(record.patterns)) {
        continue;
      }
      rules.push({
        category: record.category as CategoryId,
        patterns: record.patterns.filter((pattern): pattern is string => typeof pattern === "string"),
      });
    }
    return rules;
  } catch (error) {
    if (error instanceof OpenBankError) {
      throw error;
    }
    throw new OpenBankError(
      "Unable to read custom categorisation rules.",
      "INVALID_RULES",
      "Check OPEN_BANK_RULES_PATH points to a readable JSON file.",
    );
  }
}

export function categorizeText(text: string, extraRules: CategoryRule[] = []): CategoryId {
  const haystack = text.toLowerCase();
  for (const rule of [...extraRules, ...BUILTIN_RULES]) {
    if (rule.patterns.some((pattern) => haystack.includes(pattern.toLowerCase()))) {
      return rule.category;
    }
  }
  return "uncategorized";
}

export function categorizeTransaction(tx: Transaction, extraRules: CategoryRule[] = []): Transaction {
  const text = [tx.description, tx.merchant, tx.counterparty].filter(Boolean).join(" ");
  let category = categorizeText(text, extraRules);
  if (category === "uncategorized" && tx.amount > 0) {
    category = "income";
  }
  return { ...tx, category };
}

export function categorizeAll(transactions: Transaction[], extraRules: CategoryRule[] = []): Transaction[] {
  return transactions.map((tx) => categorizeTransaction(tx, extraRules));
}
