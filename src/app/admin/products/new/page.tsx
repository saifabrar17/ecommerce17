import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ProductForm } from "@/components/admin/ProductForm";

export default async function NewProductPage() {
  const session = await requireAdmin();
  if (!session) {
    redirect("/login?callbackUrl=/admin");
  }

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
