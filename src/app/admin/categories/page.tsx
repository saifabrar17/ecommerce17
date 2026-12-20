import { db } from "@/lib/db";
import { CategoriesManager } from "@/components/admin/CategoriesManager";

export default async function AdminCategoriesPage() {
  const categories = await db.category.findMany({
    orderBy: [{ name: "asc" }],
    include: {
      parent: { select: { id: true, name: true } },
      specTemplates: {
        orderBy: [{ sortOrder: "asc" }, { group: "asc" }, { keyName: "asc" }],
      },
      _count: {
        select: { products: true, children: true, specTemplates: true },
      },
    },
  });

  return <CategoriesManager initialCategories={categories} />;
}
