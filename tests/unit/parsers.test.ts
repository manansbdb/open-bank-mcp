import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCamt053 } from "../../src/parsers/camt053.js";
import { parseCsv } from "../../src/parsers/csv.js";
import { parseStatementContent } from "../../src/parsers/detect.js";
import { parseMt940 } from "../../src/parsers/mt940.js";
import { parseOfx } from "../../src/parsers/ofx.js";

const fixtures = path.join(process.cwd(), "tests/fixtures");

describe("statement parsers", () => {
  it("parses OFX SGML 1.x", async () => {
    const content = await readFile(path.join(fixtures, "sample.ofx"), "utf8");
    const parsed = parseOfx(content, "sample.ofx");
    expect(parsed.accounts[0]?.currency).toBe("EUR");
    expect(parsed.accounts[0]?.ibanMasked).toBe("PT50****0001");
    expect(parsed.transactions).toHaveLength(2);
    expect(parsed.transactions[0]?.amount).toBe(-54.2);
    expect(parsed.balances[0]?.current).toBe(2840.55);
  });

  it("parses QFX / OFX XML 2.x", async () => {
    const content = await readFile(path.join(fixtures, "sample-qfx.xml"), "utf8");
    const parsed = parseOfx(content, "sample-qfx.xml");
    expect(parsed.accounts[0]?.currency).toBe("GBP");
    expect(parsed.transactions[0]?.merchant).toBe("Tesco");
    expect(parsed.transactions[0]?.amount).toBe(-42.3);
  });

  it("parses CAMT.053 XML", async () => {
    const content = await readFile(path.join(fixtures, "sample.camt053.xml"), "utf8");
    const parsed = parseCamt053(content);
    expect(parsed.accounts[0]?.ibanMasked).toBe("DE89****0000");
    expect(parsed.transactions).toHaveLength(2);
    expect(parsed.transactions[0]?.amount).toBe(-13.99);
    expect(parsed.transactions[1]?.amount).toBe(3200);
    expect(parsed.balances[0]?.current).toBe(1200);
  });

  it("parses MT940 / STA", async () => {
    const content = await readFile(path.join(fixtures, "sample.sta"), "utf8");
    const parsed = parseMt940(content);
    expect(parsed.transactions).toHaveLength(2);
    expect(parsed.transactions[0]?.amount).toBe(-54.2);
    expect(parsed.transactions[1]?.amount).toBe(3200);
    expect(parsed.balances[0]?.current).toBe(4145.8);
  });

  it("auto-detects Revolut, Nubank and N26 CSV layouts", async () => {
    const revolut = parseCsv(await readFile(path.join(fixtures, "revolut.csv"), "utf8"));
    expect(revolut.transactions[0]?.currency).toBe("EUR");
    expect(revolut.transactions[0]?.amount).toBe(-54.2);

    const nubank = parseCsv(await readFile(path.join(fixtures, "nubank.csv"), "utf8"));
    expect(nubank.accounts[0]?.currency).toBe("BRL");
    expect(nubank.transactions[1]?.amount).toBe(8500);

    const n26 = parseCsv(await readFile(path.join(fixtures, "n26.csv"), "utf8"));
    expect(n26.transactions).toHaveLength(2);
    expect(n26.transactions[0]?.description).toContain("Time Out");
  });

  it("detects formats from content", async () => {
    const ofx = parseStatementContent(await readFile(path.join(fixtures, "sample.ofx"), "utf8"), "unknown.txt");
    expect(ofx.format === "ofx" || ofx.format === "qfx").toBe(true);
    const camt = parseStatementContent(await readFile(path.join(fixtures, "sample.camt053.xml"), "utf8"), "statement.xml");
    expect(camt.format).toBe("camt053");
  });
});
