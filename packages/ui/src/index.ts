import type { AdminMetrics, CartItem, OrderSummary, Product } from "@monorepo/types";
import { formatCurrency } from "@monorepo/utils";

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderProductCard(product: Product): string {
  const status = product.inStock ? "In stock" : "Out of stock";
  return [
    `<article class="product-card" data-sku="${escapeHtml(product.sku)}">`,
    `  <h3>${escapeHtml(product.name)}</h3>`,
    `  <span class="category">${escapeHtml(product.category)}</span>`,
    `  <strong class="price">${formatCurrency(product.priceCents)}</strong>`,
    `  <span class="status">${status}</span>`,
    `</article>`
  ].join("\n");
}

export function renderCartTable(items: CartItem[]): string {
  if (items.length === 0) {
    return `<p class="empty-cart">Your cart is empty.</p>`;
  }
  const rows = items
    .map((item) => {
      const lineTotal = item.product.priceCents * item.quantity;
      return `<tr><td>${escapeHtml(item.product.name)}</td><td>${item.quantity}</td><td>${formatCurrency(lineTotal)}</td></tr>`;
    })
    .join("");
  return `<table class="cart-table"><tbody>${rows}</tbody></table>`;
}

export function renderInvoiceSummary(summary: OrderSummary): string {
  return [
    `<section class="invoice" data-order="${escapeHtml(summary.orderId)}">`,
    `  <p>Items: ${summary.itemCount}</p>`,
    `  <p>Subtotal: ${formatCurrency(summary.subtotalCents)}</p>`,
    `  <p>Discount: -${formatCurrency(summary.discountCents)}</p>`,
    `  <p>Tax: ${formatCurrency(summary.taxCents)}</p>`,
    `  <p class="total">Total: ${formatCurrency(summary.totalCents)}</p>`,
    `</section>`
  ].join("\n");
}

export function renderMetricsPanel(metrics: AdminMetrics): string {
  const categories = Object.entries(metrics.revenueByCategory)
    .map(
      ([category, cents]) =>
        `<li>${escapeHtml(category)}: ${formatCurrency(cents)}</li>`
    )
    .join("");
  return [
    `<div class="metrics-panel">`,
    `  <p>Orders: ${metrics.totalOrders}</p>`,
    `  <p>Revenue: ${formatCurrency(metrics.totalRevenueCents)}</p>`,
    `  <ul>${categories}</ul>`,
    `</div>`
  ].join("\n");
}
