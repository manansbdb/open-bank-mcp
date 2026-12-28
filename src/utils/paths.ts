import path from "node:path";
import { OpenBankError } from "./errors.js";

export function resolveSafePath(inputPath: string, allowedRoot?: string): string {
  const resolved = path.resolve(inputPath);
  if (resolved.includes("\0")) {
    throw new OpenBankError("Invalid file path.", "INVALID_PATH", "Provide a normal filesystem path without null bytes.");
  }
  if (allowedRoot) {
    const root = path.resolve(allowedRoot);
    const relative = path.relative(root, resolved);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new OpenBankError(
        "File path is outside the allowed data directory.",
        "PATH_TRAVERSAL",
        "Use a path inside OPEN_BANK_DATA_DIR or pass an explicit file that you control.",
      );
    }
  }
  return resolved;
}

export function envFlag(name: string): boolean {
  const value = process.env[name];
  if (!value) {
    return false;
  }
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

export function splitCsvEnv(name: string): string[] {
  const value = process.env[name];
  if (!value) {
    return [];
  }
  return value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}
