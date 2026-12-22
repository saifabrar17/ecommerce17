import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getEffectivePrice } from "@/lib/store-utils";
import { OfflineOrderForm, type VariantOption } from "@/components/admin/OfflineOrderForm";

async function OfflineOrderLoader() {
  const session = await requireAdmin();
  if (!session) {
    redirect("/login?callbackUrl=/admin/orders/new");
  }

  const rows = await db.productVariant.findMany({
    orderBy: [{ product: { name: "asc" } }, { label: "asc" }],
    select: {
      id: true,
      sku: true,
      label: true,
      priceOverride: true,
      stockQty: true,
      product: {
        select: {
          name: true,
          regularPrice: true,
          salePrice: true,
          fulfillmentMode: true,
        },
      },
    },
  });

  const variants: VariantOption[] = rows.map((v) => ({
    id: v.id,
    sku: v.sku,
    label: v.label,
    productName: v.product.name,
    defaultPrice: getEffectivePrice(
      v.product.regularPrice,
      v.product.salePrice,
      v.priceOverride
    ),
    stockQty: v.stockQty,
    fulfillmentMode: v.product.fulfillmentMode,
  }));

  return <OfflineOrderForm variants={variants} />;
}

export default function NewOfflineOrderPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-zinc-200/70" />}>
      <OfflineOrderLoader />
    </Suspense>
  );
}
