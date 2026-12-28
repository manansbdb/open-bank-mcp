import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ParsedStatement, StatementFormat } from "../types.js";
import { OpenBankError } from "../utils/errors.js";
import { parseCamt053 } from "./camt053.js";
import { parseCsv } from "./csv.js";
import { parseMt940 } from "./mt940.js";
import { parseOfx } from "./ofx.js";

export function detectFormat(filename: string, content: string): StatementFormat {
  const ext = path.extname(filename).toLowerCase();
  const sample = content.slice(0, 4000).toUpperCase();
  if (ext === ".ofx" || sample.includes("OFXHEADER") || sample.includes("<OFX>")) {
    return "ofx";
  }
  if (ext === ".qfx") {
    return "qfx";
  }
  if (ext === ".xml" || sample.includes("CAMT.053") || sample.includes("BKTOCSTMRSTMT")) {
    return "camt053";
  }
  if (ext === ".sta" || ext === ".mt940" || sample.includes(":20:") && sample.includes(":61:")) {
    return "mt940";
  }
  if (ext === ".csv" || ext === ".txt") {
    return "csv";
  }
  if (sample.includes(":61:") && sample.includes(":25:")) {
    return "mt940";
  }
  if (content.includes(",") || content.includes(";")) {
    return "csv";
  }
  throw new OpenBankError(
    `Unable to detect statement format for ${path.basename(filename)}.`,
    "UNKNOWN_FORMAT",
    "Supported formats: OFX/QFX, CAMT.053 XML, MT940/STA, CSV.",
  );
}

export function parseStatementContent(content: string, filename: string, format?: StatementFormat): ParsedStatement {
  const detected = format ?? detectFormat(filename, content);
  switch (detected) {
    case "ofx":
    case "qfx":
      return parseOfx(content, filename);
    case "camt053":
      return parseCamt053(content, filename);
    case "mt940":
      return parseMt940(content, filename);
    case "csv":
      return parseCsv(content, filename);
    default: {
      const exhaustive: never = detected;
      throw new OpenBankError(`Unsupported format: ${String(exhaustive)}`, "UNKNOWN_FORMAT");
    }
  }
}

export async function parseStatementFile(filePath: string, format?: StatementFormat): Promise<ParsedStatement> {
  const content = await readFile(filePath, "utf8");
  return parseStatementContent(content, filePath, format);
}
