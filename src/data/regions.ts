import type { CountryInfo } from "../types.js";

const EU_RAILS = ["SEPA", "SEPA Instant", "SWIFT", "Cards"];
const PSD2_PROVIDERS = ["enable-banking", "gocardless", "local"];

export const EUROPEAN_COUNTRIES: readonly CountryInfo[] = [
  { code: "AT", name: "Austria", namePt: "Áustria", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "BE", name: "Belgium", namePt: "Bélgica", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "BG", name: "Bulgaria", namePt: "Bulgária", region: "europe", currencies: ["BGN", "EUR"], rails: ["SEPA", "BISERA", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "HR", name: "Croatia", namePt: "Croácia", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "CY", name: "Cyprus", namePt: "Chipre", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "CZ", name: "Czechia", namePt: "Chéquia", region: "europe", currencies: ["CZK", "EUR"], rails: ["SEPA", "CERTIS", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "DK", name: "Denmark", namePt: "Dinamarca", region: "europe", currencies: ["DKK", "EUR"], rails: ["SEPA", "Straksclearing", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "EE", name: "Estonia", namePt: "Estónia", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "FI", name: "Finland", namePt: "Finlândia", region: "europe", currencies: ["EUR"], rails: ["SEPA", "Siirto", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "FR", name: "France", namePt: "França", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "DE", name: "Germany", namePt: "Alemanha", region: "europe", currencies: ["EUR"], rails: ["SEPA", "SEPA Instant", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "GR", name: "Greece", namePt: "Grécia", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "HU", name: "Hungary", namePt: "Hungria", region: "europe", currencies: ["HUF", "EUR"], rails: ["SEPA", "GIRO", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "IE", name: "Ireland", namePt: "Irlanda", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "IT", name: "Italy", namePt: "Itália", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "LV", name: "Latvia", namePt: "Letónia", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "LT", name: "Lithuania", namePt: "Lituânia", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "LU", name: "Luxembourg", namePt: "Luxemburgo", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "MT", name: "Malta", namePt: "Malta", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "NL", name: "Netherlands", namePt: "Países Baixos", region: "europe", currencies: ["EUR"], rails: ["SEPA", "iDEAL", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "PL", name: "Poland", namePt: "Polónia", region: "europe", currencies: ["PLN", "EUR"], rails: ["SEPA", "Elixir", "Express Elixir", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "PT", name: "Portugal", namePt: "Portugal", region: "europe", currencies: ["EUR"], rails: ["SEPA", "MB WAY", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "RO", name: "Romania", namePt: "Roménia", region: "europe", currencies: ["RON", "EUR"], rails: ["SEPA", "ReGIS", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "SK", name: "Slovakia", namePt: "Eslováquia", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "SI", name: "Slovenia", namePt: "Eslovénia", region: "europe", currencies: ["EUR"], rails: EU_RAILS, liveProviders: PSD2_PROVIDERS },
  { code: "ES", name: "Spain", namePt: "Espanha", region: "europe", currencies: ["EUR"], rails: ["SEPA", "Bizum", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "SE", name: "Sweden", namePt: "Suécia", region: "europe", currencies: ["SEK", "EUR"], rails: ["SEPA", "Swish", "Bankgirot", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "NO", name: "Norway", namePt: "Noruega", region: "europe", currencies: ["NOK", "EUR"], rails: ["SEPA", "NICS", "Vipps", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "IS", name: "Iceland", namePt: "Islândia", region: "europe", currencies: ["ISK", "EUR"], rails: ["SEPA", "RB", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "LI", name: "Liechtenstein", namePt: "Listenstaine", region: "europe", currencies: ["CHF", "EUR"], rails: ["SEPA", "SIC", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "GB", name: "United Kingdom", namePt: "Reino Unido", region: "europe", currencies: ["GBP", "EUR"], rails: ["Faster Payments", "BACS", "CHAPS", "SEPA", "SWIFT", "Cards"], liveProviders: PSD2_PROVIDERS },
  { code: "CH", name: "Switzerland", namePt: "Suíça", region: "europe", currencies: ["CHF", "EUR"], rails: ["SIC", "SEPA", "SWIFT", "Cards"], liveProviders: ["enable-banking", "local"] },
];

export const SOUTH_AMERICAN_COUNTRIES: readonly CountryInfo[] = [
  { code: "BR", name: "Brazil", namePt: "Brasil", region: "south_america", currencies: ["BRL"], rails: ["PIX", "TED", "DOC", "Boleto", "Open Finance Brasil", "Cards"], liveProviders: ["pluggy", "belvo", "local"] },
  { code: "AR", name: "Argentina", namePt: "Argentina", region: "south_america", currencies: ["ARS", "USD"], rails: ["Transferencias 3.0", "DEBIN", "SWIFT", "Cards"], liveProviders: ["belvo", "local"] },
  { code: "CL", name: "Chile", namePt: "Chile", region: "south_america", currencies: ["CLP", "USD"], rails: ["TEF", "CCA", "SWIFT", "Cards"], liveProviders: ["belvo", "local"] },
  { code: "CO", name: "Colombia", namePt: "Colômbia", region: "south_america", currencies: ["COP", "USD"], rails: ["ACH Colombia", "Transfiya", "SWIFT", "Cards"], liveProviders: ["belvo", "pluggy", "local"] },
  { code: "PE", name: "Peru", namePt: "Peru", region: "south_america", currencies: ["PEN", "USD"], rails: ["CCE", "Yape", "SWIFT", "Cards"], liveProviders: ["belvo", "local"] },
  { code: "UY", name: "Uruguay", namePt: "Uruguai", region: "south_america", currencies: ["UYU", "USD"], rails: ["SPI", "SWIFT", "Cards"], liveProviders: ["local"] },
  { code: "PY", name: "Paraguay", namePt: "Paraguai", region: "south_america", currencies: ["PYG", "USD"], rails: ["SIPAP", "SWIFT", "Cards"], liveProviders: ["local"] },
  { code: "EC", name: "Ecuador", namePt: "Equador", region: "south_america", currencies: ["USD"], rails: ["SPI", "SWIFT", "Cards"], liveProviders: ["local"] },
  { code: "BO", name: "Bolivia", namePt: "Bolívia", region: "south_america", currencies: ["BOB", "USD"], rails: ["ACH Bolivia", "SWIFT", "Cards"], liveProviders: ["local"] },
  { code: "VE", name: "Venezuela", namePt: "Venezuela", region: "south_america", currencies: ["VES", "USD"], rails: ["SIMF", "SWIFT", "Cards"], liveProviders: ["local"] },
  { code: "GY", name: "Guyana", namePt: "Guiana", region: "south_america", currencies: ["GYD", "USD"], rails: ["ACH Guyana", "SWIFT", "Cards"], liveProviders: ["local"] },
  { code: "SR", name: "Suriname", namePt: "Suriname", region: "south_america", currencies: ["SRD", "USD"], rails: ["SWIFT", "Cards"], liveProviders: ["local"] },
];

export const ALL_COUNTRIES: readonly CountryInfo[] = [
  ...EUROPEAN_COUNTRIES,
  ...SOUTH_AMERICAN_COUNTRIES,
];

export const EUROPEAN_CURRENCIES = [
  "EUR",
  "GBP",
  "CHF",
  "PLN",
  "SEK",
  "NOK",
  "DKK",
  "CZK",
  "HUF",
  "RON",
  "BGN",
  "ISK",
] as const;

export const SOUTH_AMERICAN_CURRENCIES = [
  "BRL",
  "ARS",
  "CLP",
  "COP",
  "PEN",
  "UYU",
  "PYG",
  "USD",
  "BOB",
  "VES",
  "GYD",
  "SRD",
] as const;

export function getCountry(code: string): CountryInfo | undefined {
  const normalized = code.trim().toUpperCase();
  return ALL_COUNTRIES.find((country) => country.code === normalized);
}

export function listCountries(region?: "europe" | "south_america"): CountryInfo[] {
  if (region === "europe") {
    return [...EUROPEAN_COUNTRIES];
  }
  if (region === "south_america") {
    return [...SOUTH_AMERICAN_COUNTRIES];
  }
  return [...ALL_COUNTRIES];
}
