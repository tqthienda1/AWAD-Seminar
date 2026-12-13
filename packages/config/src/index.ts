export interface AppConfig {
  taxRate: number;
  strictMode: boolean;
  currency: string;
}

const DEFAULT_TAX_RATE = 0.1;

export function getTaxRate(): number {
  const raw = process.env.APP_TAX_RATE;
  if (raw === undefined || raw.trim() === "") {
    return DEFAULT_TAX_RATE;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return DEFAULT_TAX_RATE;
  }
  return parsed;
}

export function isStrictMode(): boolean {
  return process.env.APP_STRICT_MODE === "true";
}

export function getAppConfig(): AppConfig {
  return {
    taxRate: getTaxRate(),
    strictMode: isStrictMode(),
    currency: "USD"
  };
}
