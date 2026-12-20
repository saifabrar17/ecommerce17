import { db } from "@/lib/db";
import { BrandsManager } from "@/components/admin/BrandsManager";

export default async function AdminBrandsPage() {
  const brands = await db.brand.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { products: true } },
    },
  });

  return <BrandsManager initialBrands={brands} />;
}
