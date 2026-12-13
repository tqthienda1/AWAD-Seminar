import { describe, expect, it } from "vitest";
import type { DiscountRules, Product } from "@monorepo/types";
import { renderCheckoutPage, renderStorefrontPage } from "../src/index.js";

const SAMPLE_PRODUCTS: Product[] = [
  {
    sku: "MON-27",
    name: "27-inch Monitor",
    category: "displays",
    priceCents: 32000,
    inStock: true
  },
  {
    sku: "USB-C-1",
    name: "USB-C Dock",
    category: "accessories",
    priceCents: 8900,
    inStock: false
  }
];

const RULES: DiscountRules = {
  bulkThreshold: 5,
  bulkDiscountRate: 0.1,
  vipDiscountRate: 0.15,
  maxDiscountRate: 0.25
};

describe("@monorepo/web", () => {
  it("renders paginated storefront catalog safely", () => {
    const html = renderStorefrontPage("Tech <Store>", SAMPLE_PRODUCTS, 1, 1);
    expect(html).toContain("Tech &lt;Store&gt;");
    expect(html).toContain("Page 1 of 2");
    expect(html).toContain("27-inch Monitor");
    expect(html).not.toContain("USB-C Dock");
  });

  it("renders checkout view with cart table and invoice total", () => {
    const html = renderCheckoutPage(
      {
        orderId: "WEB-42",
        customerTier: "standard",
        items: [{ product: SAMPLE_PRODUCTS[0], quantity: 1 }]
      },
      RULES
    );
    expect(html).toContain("Checkout: WEB-42");
    expect(html).toContain("$352.00");
  });
});
