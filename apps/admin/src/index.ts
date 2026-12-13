import type { AdminMetrics, CartItem, OrderSummary } from "@monorepo/types";
import { escapeHtml, renderMetricsPanel } from "@monorepo/ui";
import { formatCurrency, groupRevenueByCategory } from "@monorepo/utils";

export function buildAdminMetrics(
  orders: OrderSummary[],
  soldItems: CartItem[]
): AdminMetrics {
  const totalRevenueCents = orders.reduce(
    (sum, order) => sum + order.totalCents,
    0
  );
  return {
    totalOrders: orders.length,
    totalRevenueCents,
    revenueByCategory: groupRevenueByCategory(soldItems)
  };
}

export function renderAdminDashboard(
  title: string,
  orders: OrderSummary[],
  soldItems: CartItem[]
): string {
  const metrics = buildAdminMetrics(orders, soldItems);
  return [
    `<section class="admin-dashboard">`,
    `  <h1>${escapeHtml(title)}</h1>`,
    `  ${renderMetricsPanel(metrics)}`,
    `</section>`
  ].join("\n");
}

function escapeCsvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function exportOrdersToCsv(orders: OrderSummary[]): string {
  const header = "orderId,itemCount,subtotal,discount,tax,total";
  const rows = orders.map((order) =>
    [
      escapeCsvCell(order.orderId),
      String(order.itemCount),
      escapeCsvCell(formatCurrency(order.subtotalCents)),
      escapeCsvCell(formatCurrency(order.discountCents)),
      escapeCsvCell(formatCurrency(order.taxCents)),
      escapeCsvCell(formatCurrency(order.totalCents))
    ].join(",")
  );
  return [header, ...rows].join("\n");
}
