import { afterEach, describe, expect, it } from "vitest";
import { getCatalogStats, loadDiscountRules, processOrder } from "../src/index.js";

describe("@monorepo/api", () => {
  const originalStrict = process.env.APP_STRICT_MODE;
  const originalTax = process.env.APP_TAX_RATE;

  afterEach(() => {
    if (originalStrict === undefined) {
      delete process.env.APP_STRICT_MODE;
    } else {
      process.env.APP_STRICT_MODE = originalStrict;
    }
    if (originalTax === undefined) {
      delete process.env.APP_TAX_RATE;
    } else {
      process.env.APP_TAX_RATE = originalTax;
    }
  });

  it("loads shared discount rules and processes valid orders", () => {
    delete process.env.APP_TAX_RATE;
    const rules = loadDiscountRules();
    expect(rules.bulkThreshold).toBe(5);

    const summary = processOrder(
      {
        orderId: "API-10",
        customerTier: "standard",
        items: [
          {
            product: {
              sku: "ssd-1tb",
              name: "NVMe SSD 1TB",
              category: "storage",
              priceCents: 10000,
              inStock: true
            },
            quantity: 5
          }
        ]
      },
      rules
    );

    expect(summary).toEqual({
      orderId: "API-10",
      itemCount: 5,
      subtotalCents: 50000,
      discountCents: 5000,
      taxCents: 4500,
      totalCents: 49500
    });
  });

  it("rejects invalid payloads and out-of-stock orders in strict mode", () => {
    expect(() => processOrder({ orderId: "" })).toThrow("Invalid order payload");

    process.env.APP_STRICT_MODE = "true";
    expect(() =>
      processOrder({
        orderId: "API-11",
        customerTier: "standard",
        items: [
          {
            product: {
              sku: "gpu 4070",
              name: "GPU",
              category: "components",
              priceCents: 50000,
              inStock: false
            },
            quantity: 1
          }
        ]
      })
    ).toThrow("Product out of stock: GPU-4070");
  });

  it("computes catalog stats with normalized SKUs", () => {
    const stats = getCatalogStats([
      {
        sku: " ab 12 ",
        name: "Cable",
        category: "accessories",
        priceCents: 1200,
        inStock: true
      }
    ]);
    expect(stats).toEqual({
      total: 1,
      inStock: 1,
      normalizedSkus: ["AB-12"]
    });
  });
});
