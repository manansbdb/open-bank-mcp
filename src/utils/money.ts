export function parseAmount(raw: string | number | undefined | null): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (raw === undefined || raw === null) {
    return 0;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return 0;
  }

  const negative = /^\(.*\)$/.test(trimmed) || trimmed.startsWith("-") || trimmed.endsWith("-");
  let numeric = trimmed.replace(/[()\s]/g, "").replace(/^[+-]/, "").replace(/-$/, "");

  const lastComma = numeric.lastIndexOf(",");
  const lastDot = numeric.lastIndexOf(".");
  if (lastComma > lastDot) {
    numeric = numeric.replace(/\./g, "").replace(",", ".");
  } else {
    numeric = numeric.replace(/,/g, "");
  }

  const value = Number.parseFloat(numeric);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return negative ? -Math.abs(value) : value;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isoDate(value: string | Date): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const compact = value.trim();
  if (/^\d{8}/.test(compact)) {
    return `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(compact)) {
    return compact.slice(0, 10);
  }
  const dmy = compact.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmy) {
    const day = dmy[1]?.padStart(2, "0") ?? "01";
    const month = dmy[2]?.padStart(2, "0") ?? "01";
    const yearRaw = dmy[3] ?? "1970";
    const year = yearRaw.length === 2 ? `20${yearRaw}` : yearRaw;
    return `${year}-${month}-${day}`;
  }
  const parsed = new Date(compact);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return compact.slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const start = Date.parse(`${a}T00:00:00Z`);
  const end = Date.parse(`${b}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
