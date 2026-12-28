import type { ProviderInfo } from "../types.js";
import { OpenBankError } from "../utils/errors.js";
import { BelvoProvider } from "./belvo.js";
import { EnableBankingProvider } from "./enable-banking.js";
import { GoCardlessProvider } from "./gocardless.js";
import { LocalProvider } from "./local.js";
import { PluggyProvider } from "./pluggy.js";
import type { BankProvider } from "./types.js";

const local = new LocalProvider();
const enableBanking = new EnableBankingProvider();
const gocardless = new GoCardlessProvider();
const pluggy = new PluggyProvider();
const belvo = new BelvoProvider();

const PROVIDERS: BankProvider[] = [local, enableBanking, gocardless, pluggy, belvo];

export function listProviderInfo(): ProviderInfo[] {
  return [
    {
      id: "local",
      name: local.name,
      regions: ["europe", "south_america"],
      live: false,
      requiresCredentials: false,
      configured: true,
      readOnly: true,
      description: "Default offline provider. Reads OFX/QFX, CAMT.053, MT940/STA and CSV files. Supports demo mode.",
    },
    {
      id: "enable-banking",
      name: enableBanking.name,
      regions: ["europe"],
      live: true,
      requiresCredentials: true,
      configured: enableBanking.isConfigured(),
      readOnly: true,
      description: "BYOK Enable Banking API covering 2,500+ banks across EU/EEA/UK/CH. Read-only AIS.",
    },
    {
      id: "gocardless",
      name: gocardless.name,
      regions: ["europe"],
      live: true,
      requiresCredentials: true,
      configured: gocardless.isConfigured(),
      readOnly: true,
      description: "BYOK GoCardless Bank Account Data covering 2,300+ banks across EU/EEA/UK. Read-only AIS.",
    },
    {
      id: "pluggy",
      name: pluggy.name,
      regions: ["south_america"],
      live: true,
      requiresCredentials: true,
      configured: pluggy.isConfigured(),
      readOnly: true,
      description: "BYOK Pluggy Open Finance for Brazil and LATAM. Read-only items, accounts and transactions.",
    },
    {
      id: "belvo",
      name: belvo.name,
      regions: ["south_america"],
      live: true,
      requiresCredentials: true,
      configured: belvo.isConfigured(),
      readOnly: true,
      description: "BYOK Belvo Open Finance for LATAM. Read-only accounts and transactions.",
    },
  ];
}

export function getProvider(id?: string): BankProvider {
  const requested = (id ?? process.env["OPEN_BANK_PROVIDER"] ?? "local").trim().toLowerCase();
  const provider = PROVIDERS.find((item) => item.id === requested);
  if (!provider) {
    throw new OpenBankError(
      `Unknown provider '${requested}'.`,
      "UNKNOWN_PROVIDER",
      "Use one of: local, enable-banking, gocardless, pluggy, belvo.",
    );
  }
  return provider;
}

export function getGoCardlessProvider(): GoCardlessProvider {
  return gocardless;
}
