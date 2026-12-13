import { getTaxRate } from "@monorepo/config";
import type {
  CartItem,
  DiscountRules,
  OrderInput,
  OrderSummary
} from "@monorepo/types";

export function formatCurrency(cents: number, currency = "USD"): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency
  }).format(dollars);
}

export function normalizeSku(sku: string): string {
  return sku.trim().toUpperCase().replace(/[^A-Z0-9-]+/g, "-");
}

export function calculateSubtotal(items: CartItem[]): number {
  return items.reduce(
    (sum, item) => sum + item.product.priceCents * item.quantity,
    0
  );
}

export function calculateDiscountRate(
  order: OrderInput,
  rules: DiscountRules
): number {
  const totalQuantity = order.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
  let rate = 0;
  if (totalQuantity >= rules.bulkThreshold) {
    rate += rules.bulkDiscountRate;
  }
  if (order.customerTier === "vip") {
    rate += rules.vipDiscountRate;
  }
  return Math.min(rate, rules.maxDiscountRate);
}

export function calculateOrderSummary(
  order: OrderInput,
  rules: DiscountRules
): OrderSummary {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalCents = calculateSubtotal(order.items);
  const discountRate = calculateDiscountRate(order, rules);
  const discountCents = Math.round(subtotalCents * discountRate);
  const taxableCents = subtotalCents - discountCents;
  const taxCents = Math.round(taxableCents * getTaxRate());
  const totalCents = taxableCents + taxCents;

  return {
    orderId: order.orderId,
    itemCount,
    subtotalCents,
    discountCents,
    taxCents,
    totalCents
  };
}

export function paginate<T>(
  items: T[],
  page: number,
  pageSize: number
): { items: T[]; page: number; totalPages: number } {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalPages = Math.max(1, Math.ceil(items.length / safePageSize));
  const safePage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  const start = (safePage - 1) * safePageSize;
  return {
    items: items.slice(start, start + safePageSize),
    page: safePage,
    totalPages
  };
}

export function groupRevenueByCategory(
  items: CartItem[]
): Record<string, number> {
  const grouped: Record<string, number> = {};
  for (const item of items) {
    const category = item.product.category;
    grouped[category] =
      (grouped[category] ?? 0) + item.product.priceCents * item.quantity;
  }
  return grouped;
}
