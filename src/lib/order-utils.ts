import type {
  ExpenseCategory,
  OrderSource,
  OrderStatus,
  PaymentStatus,
  ReturnCondition,
  ReturnStatus,
  WarrantyClaimStatus,
} from "@prisma/client";

export const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

export function normalizeBdPhone(raw: string): string {
  const digitsOnly = raw.replace(/[\s\-()]/g, "");
  if (digitsOnly.startsWith("+880")) {
    return digitsOnly.slice(3);
  }
  if (digitsOnly.startsWith("880")) {
    return digitsOnly.slice(2);
  }
  return digitsOnly;
}

export function isValidBdPhone(raw: string): boolean {
  return BD_PHONE_REGEX.test(normalizeBdPhone(raw));
}

export const BD_DIVISIONS = [
  "Dhaka",
  "Chattogram",
  "Rajshahi",
  "Khulna",
  "Barishal",
  "Sylhet",
  "Rangpur",
  "Mymensingh",
] as const;

export const BD_DISTRICTS_BY_DIVISION: Record<string, string[]> = {
  Dhaka: [
    "Dhaka",
    "Gazipur",
    "Narayanganj",
    "Tangail",
    "Narsingdi",
    "Manikganj",
    "Munshiganj",
    "Faridpur",
    "Gopalganj",
    "Madaripur",
    "Rajbari",
    "Shariatpur",
    "Kishoreganj",
  ],
  Chattogram: [
    "Chattogram",
    "Cox's Bazar",
    "Cumilla",
    "Feni",
    "Noakhali",
    "Brahmanbaria",
    "Chandpur",
    "Lakshmipur",
    "Rangamati",
    "Bandarban",
    "Khagrachhari",
  ],
  Rajshahi: [
    "Rajshahi",
    "Bogura",
    "Pabna",
    "Sirajganj",
    "Natore",
    "Naogaon",
    "Chapainawabganj",
    "Joypurhat",
  ],
  Khulna: [
    "Khulna",
    "Jashore",
    "Satkhira",
    "Kushtia",
    "Bagerhat",
    "Chuadanga",
    "Jhenaidah",
    "Magura",
    "Meherpur",
    "Narail",
  ],
  Barishal: [
    "Barishal",
    "Bhola",
    "Patuakhali",
    "Pirojpur",
    "Barguna",
    "Jhalokathi",
  ],
  Sylhet: ["Sylhet", "Moulvibazar", "Habiganj", "Sunamganj"],
  Rangpur: [
    "Rangpur",
    "Dinajpur",
    "Gaibandha",
    "Kurigram",
    "Lalmonirhat",
    "Nilphamari",
    "Panchagarh",
    "Thakurgaon",
  ],
  Mymensingh: ["Mymensingh", "Jamalpur", "Netrokona", "Sherpur"],
};

export function generateOrderNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BNF-${yy}${mm}-${rand}`;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "Pending Confirmation",
  CONFIRMED: "Confirmed",
  SOURCING_CHINA: "Sourcing in China",
  IN_TRANSIT: "In Transit (Air Cargo)",
  ARRIVED_BD: "Arrived in BD",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  RETURNED: "Returned",
  CANCELLED: "Cancelled",
};

export const ORDER_STATUS_CLASSES: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300",
  CONFIRMED: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300",
  SOURCING_CHINA: "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300",
  IN_TRANSIT: "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300",
  ARRIVED_BD: "border-cyan-200 bg-cyan-50 text-cyan-800 dark:border-cyan-800/60 dark:bg-cyan-950/50 dark:text-cyan-300",
  PACKED: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300",
  SHIPPED: "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/50 dark:text-teal-300",
  DELIVERED: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300",
  RETURNED: "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-800/60 dark:bg-orange-950/50 dark:text-orange-300",
  CANCELLED: "border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-300",
};

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  WEBSITE: "Website",
  FACEBOOK: "Facebook",
  WHATSAPP: "WhatsApp",
  WALK_IN: "Walk-in",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PARTIAL_PAID: "Partial Paid",
  PAID: "Paid",
  REFUNDED: "Refunded",
};

export const RETURN_CONDITION_LABELS: Record<ReturnCondition, string> = {
  RESELLABLE: "Resellable",
  DEFECTIVE: "Defective",
  DAMAGED: "Damaged",
};

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  REQUESTED: "Requested",
  APPROVED: "Approved",
  RECEIVED: "Received",
  REFUNDED: "Refunded",
  REJECTED: "Rejected",
};

export const WARRANTY_CLAIM_STATUS_LABELS: Record<WarrantyClaimStatus, string> = {
  OPEN: "Open",
  DIAGNOSING: "Diagnosing",
  SENT_FOR_REPAIR: "Sent for Repair",
  REPLACED: "Replaced",
  RESOLVED: "Resolved",
  REJECTED: "Rejected",
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  ADS_MARKETING: "Ads & Marketing",
  PACKAGING: "Packaging",
  SHIPPING_LOSS: "Shipping Loss",
  RENT_UTILITIES: "Rent & Utilities",
  OTHER: "Other",
};

export const PRE_BOOK_PIPELINE_ORDER: OrderStatus[] = [
  "CONFIRMED",
  "SOURCING_CHINA",
  "IN_TRANSIT",
  "ARRIVED_BD",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
];

export const IN_STOCK_PIPELINE_ORDER: OrderStatus[] = [
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
];

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export function getWarrantyRemainingDays(endsAt: Date | string | null): number | null {
  if (!endsAt) return null;
  const end = typeof endsAt === "string" ? new Date(endsAt) : endsAt;
  const diffMs = end.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function computeVariantLandedCostBdt(variant: {
  costRmb: unknown;
  exchangeRate: unknown;
  shippingCostBdt: number;
  otherCostBdt: number;
}): number {
  const costRmb = variant.costRmb ? Number(variant.costRmb) : 0;
  const exchangeRate = variant.exchangeRate ? Number(variant.exchangeRate) : 0;
  const safeRmb = Number.isFinite(costRmb) ? Math.max(0, costRmb) : 0;
  const safeRate = Number.isFinite(exchangeRate) ? Math.max(0, exchangeRate) : 0;
  const safeShip = Number.isFinite(variant.shippingCostBdt)
    ? Math.max(0, variant.shippingCostBdt)
    : 0;
  const safeOther = Number.isFinite(variant.otherCostBdt)
    ? Math.max(0, variant.otherCostBdt)
    : 0;
  return Math.round(safeRmb * safeRate + safeShip + safeOther);
}

export type PnlRangePreset = "today" | "7d" | "30d" | "custom";

export function parsePnlDateRange(
  rangeParam?: string,
  fromParam?: string,
  toParam?: string
): { preset: PnlRangePreset; startDate: Date; endDate: Date; fromStr: string; toStr: string } {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const toDateInput = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  if (rangeParam === "custom" && fromParam && toParam) {
    const start = new Date(`${fromParam}T00:00:00`);
    const end = new Date(`${toParam}T23:59:59.999`);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
      return {
        preset: "custom",
        startDate: start,
        endDate: end,
        fromStr: fromParam,
        toStr: toParam,
      };
    }
  }

  if (rangeParam === "today") {
    return {
      preset: "today",
      startDate: startOfToday,
      endDate: endOfToday,
      fromStr: toDateInput(startOfToday),
      toStr: toDateInput(endOfToday),
    };
  }

  if (rangeParam === "7d") {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 6);
    return {
      preset: "7d",
      startDate: start,
      endDate: endOfToday,
      fromStr: toDateInput(start),
      toStr: toDateInput(endOfToday),
    };
  }

  // Default 30d
  const start = new Date(startOfToday);
  start.setDate(start.getDate() - 29);
  return {
    preset: "30d",
    startDate: start,
    endDate: endOfToday,
    fromStr: toDateInput(start),
    toStr: toDateInput(endOfToday),
  };
}
