import { afterEach, describe, expect, it } from "vitest";
import { getAppConfig, getTaxRate, isStrictMode } from "../src/index.js";

describe("@monorepo/config", () => {
  const originalTax = process.env.APP_TAX_RATE;
  const originalStrict = process.env.APP_STRICT_MODE;

  afterEach(() => {
    if (originalTax === undefined) {
      delete process.env.APP_TAX_RATE;
    } else {
      process.env.APP_TAX_RATE = originalTax;
    }
    if (originalStrict === undefined) {
      delete process.env.APP_STRICT_MODE;
    } else {
      process.env.APP_STRICT_MODE = originalStrict;
    }
  });

  it("returns default config when env vars are unset", () => {
    delete process.env.APP_TAX_RATE;
    delete process.env.APP_STRICT_MODE;
    expect(getTaxRate()).toBe(0.1);
    expect(isStrictMode()).toBe(false);
    expect(getAppConfig()).toEqual({
      taxRate: 0.1,
      strictMode: false,
      currency: "USD"
    });
  });

  it("reads valid APP_TAX_RATE and APP_STRICT_MODE overrides", () => {
    process.env.APP_TAX_RATE = "0.08";
    process.env.APP_STRICT_MODE = "true";
    expect(getTaxRate()).toBe(0.08);
    expect(isStrictMode()).toBe(true);
  });

  it("falls back to default tax rate on invalid APP_TAX_RATE", () => {
    process.env.APP_TAX_RATE = "-0.5";
    expect(getTaxRate()).toBe(0.1);
    process.env.APP_TAX_RATE = "not-a-number";
    expect(getTaxRate()).toBe(0.1);
  });
});
