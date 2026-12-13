import { afterEach, describe, expect, it } from "vitest";
import type { DiscountRules, OrderInput } from "@monorepo/types";
import {
  calculateOrderSummary,
  calculateSubtotal,
  formatCurrency,
  groupRevenueByCategory,
  normalizeSku,
  paginate
} from "../src/index.js";

const DEFAULT_RULES: DiscountRules = {
  bulkThreshold: 5,
  bulkDiscountRate: 0.1,
  vipDiscountRate: 0.15,
  maxDiscountRate: 0.25
};

describe("@monorepo/utils", () => {
  const originalTax = process.env.APP_TAX_RATE;

  afterEach(() => {
    if (originalTax === undefined) {
      delete process.env.APP_TAX_RATE;
    } else {
      process.env.APP_TAX_RATE = originalTax;
    }
  });

  it("formats currency and normalizes SKUs", () => {
    expect(formatCurrency(12950)).toBe("$129.50");
    expect(normalizeSku("  kb 001/pro ")).toBe("KB-001-PRO");
  });

  it("calculates order summary with bulk + vip discount and tax", () => {
    delete process.env.APP_TAX_RATE;
    const order: OrderInput = {
      orderId: "ORD-200",
      customerTier: "vip",
      items: [
        {
          product: {
            sku: "MS-01",
            name: "Wireless Mouse",
            category: "peripherals",
            priceCents: 2000,
            inStock: true
          },
          quantity: 5
        }
      ]
    };

    expect(calculateSubtotal(order.items)).toBe(10000);
    const summary = calculateOrderSummary(order, DEFAULT_RULES);
    expect(summary).toEqual({
      orderId: "ORD-200",
      itemCount: 5,
      subtotalCents: 10000,
      discountCents: 2500,
      taxCents: 750,
      totalCents: 8250
    });
  });

  it("paginates items safely within bounds and groups category revenue", () => {
    const pageResult = paginate([1, 2, 3, 4, 5], 5, 2);
    expect(pageResult).toEqual({ items: [5], page: 3, totalPages: 3 });

    const revenue = groupRevenueByCategory([
      {
        product: {
          sku: "A1",
          name: "Item A",
          category: "audio",
          priceCents: 1500,
          inStock: true
        },
        quantity: 2
      }
    ]);
    expect(revenue).toEqual({ audio: 3000 });
  });
});
