import { notFound, redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ProductForm } from "@/components/admin/ProductForm";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdmin();
  if (!session) {
    redirect("/login?callbackUrl=/admin");
  }

  const { id } = await params;

  const [product, categories, brands] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        variants: { orderBy: { createdAt: "asc" } },
        specValues: { select: { templateId: true, value: true } },
        media: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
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

  if (!product) {
    notFound();
  }

  const serializedProduct = {
    ...product,
    variants: product.variants.map((v) => ({
      ...v,
      costRmb: v.costRmb ? v.costRmb.toString() : null,
      exchangeRate: v.exchangeRate ? v.exchangeRate.toString() : null,
    })),
  };

  return (
    <ProductForm
      categories={categories}
      brands={brands}
      initialProduct={serializedProduct}
    />
  );
}
