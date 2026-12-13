import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isStrictMode } from "@monorepo/config";
import {
  isValidOrderInput,
  type DiscountRules,
  type OrderInput,
  type OrderSummary,
  type Product
} from "@monorepo/types";
import { calculateOrderSummary, normalizeSku } from "@monorepo/utils";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHARED_RULES_PATH = path.resolve(
  __dirname,
  "../../..",
  "shared/discount-rules.json"
);

export function loadDiscountRules(
  rulesPath: string = SHARED_RULES_PATH
): DiscountRules {
  const raw = fs.readFileSync(rulesPath, "utf8");
  return JSON.parse(raw) as DiscountRules;
}

export function processOrder(
  payload: unknown,
  rules: DiscountRules = loadDiscountRules()
): OrderSummary {
  if (!isValidOrderInput(payload)) {
    throw new Error("Invalid order payload");
  }
  const order: OrderInput = payload;
  if (isStrictMode()) {
    const outOfStock = order.items.find((item) => !item.product.inStock);
    if (outOfStock) {
      throw new Error(`Product out of stock: ${normalizeSku(outOfStock.product.sku)}`);
    }
  }
  return calculateOrderSummary(order, rules);
}

export function getCatalogStats(products: Product[]): {
  total: number;
  inStock: number;
  normalizedSkus: string[];
} {
  return {
    total: products.length,
    inStock: products.filter((p) => p.inStock).length,
    normalizedSkus: products.map((p) => normalizeSku(p.sku))
  };
}
