import { describe, expect, it } from "vitest";
import type { CartItem, OrderSummary } from "@monorepo/types";
import { exportOrdersToCsv, renderAdminDashboard } from "../src/index.js";

describe("@monorepo/admin", () => {
  const orders: OrderSummary[] = [
    {
      orderId: "ORD-1",
      itemCount: 2,
      subtotalCents: 10000,
      discountCents: 0,
      taxCents: 1000,
      totalCents: 11000
    }
  ];

  const soldItems: CartItem[] = [
    {
      product: {
        sku: "HD-1",
        name: "Headphones",
        category: "audio",
        priceCents: 5000,
        inStock: true
      },
      quantity: 2
    }
  ];

  it("renders admin dashboard metrics", () => {
    const html = renderAdminDashboard("Operations", orders, soldItems);
    expect(html).toContain("Operations");
    expect(html).toContain("Orders: 1");
    expect(html).toContain("audio: $100.00");
  });

  it("exports order summaries as CSV with header", () => {
    const csv = exportOrdersToCsv(orders);
    expect(csv).toContain("orderId,itemCount,subtotal,discount,tax,total");
    expect(csv).toContain("ORD-1,2,$100.00,$0.00,$10.00,$110.00");
  });
});
