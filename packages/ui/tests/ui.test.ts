import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  renderCartTable,
  renderInvoiceSummary,
  renderMetricsPanel,
  renderProductCard
} from "../src/index.js";

describe("@monorepo/ui", () => {
  it("escapes HTML to prevent XSS in product cards", () => {
    const html = renderProductCard({
      sku: "XSS-1",
      name: `<script>alert("xss")</script>`,
      category: "test",
      priceCents: 9900,
      inStock: true
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("$99.00");
    expect(escapeHtml("A & B")).toBe("A &amp; B");
  });

  it("renders empty cart, invoice summary, and admin metrics", () => {
    expect(renderCartTable([])).toContain("Your cart is empty.");
    expect(
      renderInvoiceSummary({
        orderId: "ORD-1",
        itemCount: 2,
        subtotalCents: 4000,
        discountCents: 400,
        taxCents: 360,
        totalCents: 3960
      })
    ).toContain("$39.60");
    expect(
      renderMetricsPanel({
        totalOrders: 3,
        totalRevenueCents: 15000,
        revenueByCategory: { audio: 15000 }
      })
    ).toContain("audio: $150.00");
  });
});
