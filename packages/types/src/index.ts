export interface Product {
  sku: string;
  name: string;
  category: string;
  priceCents: number;
  inStock: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface DiscountRules {
  bulkThreshold: number;
  bulkDiscountRate: number;
  vipDiscountRate: number;
  maxDiscountRate: number;
}

export interface OrderInput {
  orderId: string;
  customerTier: "standard" | "vip";
  items: CartItem[];
}

export interface OrderSummary {
  orderId: string;
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
}

export interface AdminMetrics {
  totalOrders: number;
  totalRevenueCents: number;
  revenueByCategory: Record<string, number>;
}

export function isValidProduct(value: unknown): value is Product {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.sku === "string" &&
    record.sku.trim().length > 0 &&
    typeof record.name === "string" &&
    record.name.trim().length > 0 &&
    typeof record.category === "string" &&
    record.category.trim().length > 0 &&
    typeof record.priceCents === "number" &&
    Number.isInteger(record.priceCents) &&
    record.priceCents >= 0 &&
    typeof record.inStock === "boolean"
  );
}

export function isValidCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    isValidProduct(record.product) &&
    typeof record.quantity === "number" &&
    Number.isInteger(record.quantity) &&
    record.quantity > 0
  );
}

export function isValidOrderInput(value: unknown): value is OrderInput {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.orderId === "string" &&
    record.orderId.trim().length > 0 &&
    (record.customerTier === "standard" || record.customerTier === "vip") &&
    Array.isArray(record.items) &&
    record.items.length > 0 &&
    record.items.every((item) => isValidCartItem(item))
  );
}
