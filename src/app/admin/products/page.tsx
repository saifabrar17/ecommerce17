import { db } from "@/lib/db";
import { ProductsListClient } from "@/components/admin/ProductsListClient";

export default async function AdminProductsPage() {
  const [products, categories, brands] = await Promise.all([
    db.product.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        brand: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        variants: {
          select: { id: true, sku: true, label: true, stockQty: true },
        },
        media: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          take: 1,
          select: { url: true, type: true },
        },
      },
    }),
    db.category.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        specTemplates: {
          orderBy: [{ sortOrder: "asc" }, { group: "asc" }, { keyName: "asc" }],
          select: { id: true, group: true, keyName: true, sortOrder: true },
        },
      },
    }),
    db.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <ProductsListClient
      initialProducts={products}
      categories={categories}
      brands={brands}
    />
  );
}
