const IBAN_PATTERN = /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/gi;
const LONG_DIGIT_PATTERN = /\b\d{8,}\b/g;

export function maskIban(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const compact = value.replace(/\s+/g, "").toUpperCase();
  if (compact.length < 8) {
    return "****";
  }
  return `${compact.slice(0, 4)}****${compact.slice(-4)}`;
}

export function maskAccountNumber(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const compact = value.replace(/\s+/g, "");
  if (compact.length <= 4) {
    return "****";
  }
  return `****${compact.slice(-4)}`;
}

export function redactSecrets(text: string): string {
  return text
    .replace(IBAN_PATTERN, (match) => maskIban(match) ?? "****")
    .replace(LONG_DIGIT_PATTERN, (match) => maskAccountNumber(match) ?? "****")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, "$1[redacted]")
    .replace(/(api[_-]?key|secret|token|password|authorization)(["\s:=]+)[^\s"',}]+/gi, "$1$2[redacted]");
}

export function safeLog(message: string): void {
  process.stderr.write(`${redactSecrets(message)}\n`);
}
