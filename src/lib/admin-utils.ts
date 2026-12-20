/**
 * Shared formatting, slug, and RMB-to-BDT landed cost calculation helpers.
 */

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString("en-US")}`;
}

export interface LandedCostInput {
  costRmb: number;
  exchangeRate: number;
  shippingCostBdt: number;
  otherCostBdt: number;
}

/**
 * Computes total landed cost in BDT (rounded to nearest integer Taka).
 */
export function calculateLandedCostBdt({
  costRmb,
  exchangeRate,
  shippingCostBdt,
  otherCostBdt,
}: LandedCostInput): number {
  const safeRmb = Number.isFinite(costRmb) ? Math.max(0, costRmb) : 0;
  const safeRate = Number.isFinite(exchangeRate) ? Math.max(0, exchangeRate) : 0;
  const safeShip = Number.isFinite(shippingCostBdt) ? Math.max(0, shippingCostBdt) : 0;
  const safeOther = Number.isFinite(otherCostBdt) ? Math.max(0, otherCostBdt) : 0;

  return Math.round(safeRmb * safeRate + safeShip + safeOther);
}

/**
 * Computes gross profit margin percentage relative to selling price.
 */
export function calculateMarginPercent(
  sellingPriceBdt: number,
  landedCostBdt: number
): number | null {
  if (!Number.isFinite(sellingPriceBdt) || sellingPriceBdt <= 0) {
    return null;
  }
  const profit = sellingPriceBdt - landedCostBdt;
  return Number(((profit / sellingPriceBdt) * 100).toFixed(1));
}
