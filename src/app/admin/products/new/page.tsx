import { db } from "@/lib/db";
import { ProductForm } from "@/components/admin/ProductForm";

export default async function NewProductPage() {
  const [categories, brands] = await Promise.all([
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

  return <ProductForm categories={categories} brands={brands} />;
}
