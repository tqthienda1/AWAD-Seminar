import type { CartItem, DiscountRules, OrderInput, Product } from "@monorepo/types";
import {
  escapeHtml,
  renderCartTable,
  renderInvoiceSummary,
  renderProductCard
} from "@monorepo/ui";
import { calculateOrderSummary, paginate } from "@monorepo/utils";

export function renderStorefrontPage(
  title: string,
  products: Product[],
  page = 1,
  pageSize = 6
): string {
  const paged = paginate(products, page, pageSize);
  const cards = paged.items.map((product) => renderProductCard(product)).join("\n");
  return [
    `<main class="storefront">`,
    `  <h1>${escapeHtml(title)}</h1>`,
    `  <p class="pagination">Page ${paged.page} of ${paged.totalPages}</p>`,
    `  <section class="catalog">${cards}</section>`,
    `</main>`
  ].join("\n");
}

export function renderCheckoutPage(
  order: OrderInput,
  rules: DiscountRules,
  cartPreview: CartItem[] = order.items
): string {
  const summary = calculateOrderSummary(order, rules);
  return [
    `<main class="checkout">`,
    `  <h1>Checkout: ${escapeHtml(order.orderId)}</h1>`,
    `  ${renderCartTable(cartPreview)}`,
    `  ${renderInvoiceSummary(summary)}`,
    `</main>`
  ].join("\n");
}
