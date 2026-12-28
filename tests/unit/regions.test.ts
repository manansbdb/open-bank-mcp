import { describe, expect, it } from "vitest";
import {
  ALL_COUNTRIES,
  EUROPEAN_COUNTRIES,
  EUROPEAN_CURRENCIES,
  SOUTH_AMERICAN_COUNTRIES,
  SOUTH_AMERICAN_CURRENCIES,
  getCountry,
} from "../../src/data/regions.js";

const EU = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"];
const EEA_UK_CH = ["NO", "IS", "LI", "GB", "CH"];
const LATAM = ["BR", "AR", "CL", "CO", "PE", "UY", "PY", "EC", "BO", "VE", "GY", "SR"];

describe("country and currency registry", () => {
  it("covers all 27 EU members plus EEA, UK and Switzerland", () => {
    expect(EUROPEAN_COUNTRIES).toHaveLength(32);
    for (const code of [...EU, ...EEA_UK_CH]) {
      expect(getCountry(code)?.region).toBe("europe");
    }
  });

  it("covers all 12 South American countries", () => {
    expect(SOUTH_AMERICAN_COUNTRIES).toHaveLength(12);
    for (const code of LATAM) {
      expect(getCountry(code)?.region).toBe("south_america");
    }
  });

  it("lists 44 countries in total", () => {
    expect(ALL_COUNTRIES).toHaveLength(44);
  });

  it("includes required European and South American ISO currencies", () => {
    expect([...EUROPEAN_CURRENCIES]).toEqual(["EUR", "GBP", "CHF", "PLN", "SEK", "NOK", "DKK", "CZK", "HUF", "RON", "BGN", "ISK"]);
    expect([...SOUTH_AMERICAN_CURRENCIES]).toEqual(["BRL", "ARS", "CLP", "COP", "PEN", "UYU", "PYG", "USD", "BOB", "VES", "GYD", "SRD"]);
    expect(getCountry("BR")?.currencies).toContain("BRL");
    expect(getCountry("GB")?.currencies).toContain("GBP");
    expect(getCountry("CH")?.rails).toContain("SIC");
    expect(getCountry("BR")?.rails).toContain("PIX");
  });
});
