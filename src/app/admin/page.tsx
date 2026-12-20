import Link from "next/link";
import { db } from "@/lib/db";

export default async function AdminDashboardPage() {
  const [
    productCount,
    categoryCount,
    brandCount,
    campaignCount,
    purchaseCount,
    unitCount,
    lowStockVariants,
  ] = await Promise.all([
    db.product.count(),
    db.category.count(),
    db.brand.count(),
    db.campaignBanner.count({ where: { isActive: true } }),
    db.purchaseOrder.count({ where: { status: { in: ["ORDERED", "IN_TRANSIT"] } } }),
    db.inventoryUnit.count({ where: { status: "IN_STOCK" } }),
    db.productVariant.count({ where: { stockQty: { lte: 2 } } }),
  ]);

  const stats = [
    { label: "Products", value: productCount, href: "/admin/products" },
    { label: "Categories", value: categoryCount, href: "/admin/categories" },
    { label: "Brands", value: brandCount, href: "/admin/brands" },
    { label: "Active Campaigns", value: campaignCount, href: "/admin/campaigns" },
    { label: "Open Purchases", value: purchaseCount, href: "/admin/purchases" },
    { label: "In-Stock Serials", value: unitCount, href: "/admin/purchases" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Admin Overview
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage catalog, China-import landed costs, purchases, and IMEI/serial inventory.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/products/new"
            className="rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            + Add Product
          </Link>
          <Link
            href="/admin/purchases"
            className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Log Purchase
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs transition-colors hover:border-zinc-300"
          >
            <div className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              {stat.label}
            </div>
            <div className="mt-2 text-2xl font-bold text-zinc-900">{stat.value}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-zinc-900">Inventory Alerts</h2>
          <p className="mt-1 text-sm text-zinc-600">
            <span className="font-semibold text-zinc-900">{lowStockVariants}</span> product
            variants currently have 2 or fewer units in stock.
          </p>
          <Link
            href="/admin/products"
            className="mt-3 inline-block text-sm font-medium text-zinc-900 underline underline-offset-4 hover:text-zinc-700"
          >
            Review product stock &rarr;
          </Link>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-zinc-900">Quick Setup</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Keep category spec templates updated so product specifications and storefront
            comparisons stay aligned.
          </p>
          <Link
            href="/admin/categories"
            className="mt-3 inline-block text-sm font-medium text-zinc-900 underline underline-offset-4 hover:text-zinc-700"
          >
            Manage categories &amp; specs &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
