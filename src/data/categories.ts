import type { Category } from "../types.js";

export const CATEGORIES: readonly Category[] = [
  { id: "groceries", name: "Groceries", namePt: "Supermercado", kind: "expense" },
  { id: "housing", name: "Housing / rent", namePt: "Habitação / renda", kind: "expense" },
  { id: "utilities", name: "Utilities", namePt: "Serviços / contas", kind: "expense" },
  { id: "transport", name: "Transport / fuel", namePt: "Transporte / combustível", kind: "expense" },
  { id: "dining", name: "Dining", namePt: "Restaurantes", kind: "expense" },
  { id: "subscriptions", name: "Subscriptions", namePt: "Assinaturas", kind: "expense" },
  { id: "health", name: "Health / insurance", namePt: "Saúde / seguros", kind: "expense" },
  { id: "income", name: "Salary / income", namePt: "Salário / rendimento", kind: "income" },
  { id: "transfers", name: "Transfers", namePt: "Transferências", kind: "transfer" },
  { id: "taxes", name: "Taxes", namePt: "Impostos", kind: "expense" },
  { id: "shopping", name: "Shopping", namePt: "Compras", kind: "expense" },
  { id: "entertainment", name: "Entertainment", namePt: "Lazer", kind: "expense" },
  { id: "bank_fees", name: "Bank fees", namePt: "Tarifas bancárias", kind: "expense" },
  { id: "uncategorized", name: "Uncategorized", namePt: "Sem categoria", kind: "expense" },
];
