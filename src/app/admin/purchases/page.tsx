import { db } from "@/lib/db";
import { PurchasesManager } from "@/components/admin/PurchasesManager";

export default async function AdminPurchasesPage() {
  const [purchases, variants] = await Promise.all([
    db.purchaseOrder.findMany({
      orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }],
      include: {
        items: {
          include: {
            variant: {
              select: {
                id: true,
                sku: true,
                label: true,
                requiresSerial: true,
                stockQty: true,
                product: { select: { id: true, name: true } },
              },
            },
            inventoryUnits: {
              orderBy: { createdAt: "asc" },
              select: { id: true, imeiOrSerial: true, status: true },
            },
          },
        },
      },
    }),
    db.productVariant.findMany({
      orderBy: [{ product: { name: "asc" } }, { label: "asc" }],
      select: {
        id: true,
        sku: true,
        label: true,
        requiresSerial: true,
        stockQty: true,
        product: { select: { id: true, name: true } },
      },
    }),
  ]);

  const serializedPurchases = purchases.map((po) => ({
    ...po,
    purchaseDate: po.purchaseDate.toISOString(),
    exchangeRate: po.exchangeRate.toString(),
    items: po.items.map((item) => ({
      ...item,
      unitCostRmb: item.unitCostRmb.toString(),
    })),
  }));

  return (
    <PurchasesManager
      initialPurchases={serializedPurchases}
      variants={variants}
    />
  );
}
