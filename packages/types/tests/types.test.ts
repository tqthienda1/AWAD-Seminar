import { describe, expect, it } from "vitest";
import {
  isValidCartItem,
  isValidOrderInput,
  isValidProduct
} from "../src/index.js";

describe("@monorepo/types", () => {
  const validProduct = {
    sku: "KB-001",
    name: "Mechanical Keyboard",
    category: "peripherals",
    priceCents: 12900,
    inStock: true
  };

  it("validates valid product, cart item, and order input", () => {
    expect(isValidProduct(validProduct)).toBe(true);
    expect(isValidCartItem({ product: validProduct, quantity: 2 })).toBe(true);
    expect(
      isValidOrderInput({
        orderId: "ORD-100",
        customerTier: "vip",
        items: [{ product: validProduct, quantity: 2 }]
      })
    ).toBe(true);
  });

  it("rejects negative prices, zero quantities, and empty orders", () => {
    expect(isValidProduct({ ...validProduct, priceCents: -10 })).toBe(false);
    expect(isValidCartItem({ product: validProduct, quantity: 0 })).toBe(false);
    expect(
      isValidOrderInput({
        orderId: "ORD-101",
        customerTier: "standard",
        items: []
      })
    ).toBe(false);
  });
});
