"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

interface NavItem {
  label: string;
  href: string;
  badge?: string;
}

const PRIMARY_NAV: NavItem[] = [
  { label: "Overview", href: "/admin" },
  { label: "Products", href: "/admin/products" },
  { label: "Categories & Specs", href: "/admin/categories" },
  { label: "Brands", href: "/admin/brands" },
  { label: "Purchases", href: "/admin/purchases" },
  { label: "Campaigns", href: "/admin/campaigns" },
];

const UPCOMING_NAV: NavItem[] = [
  { label: "Orders", href: "/admin/orders" },
  { label: "Returns", href: "/admin/returns" },
  { label: "Warranty", href: "/admin/warranty" },
  { label: "Expenses", href: "/admin/expenses" },
  { label: "Community", href: "/admin/community" },
];

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderLinks = (items: NavItem[]) =>
    items.map((item) => {
      const active = isNavActive(pathname, item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          aria-current={active ? "page" : undefined}
          onClick={() => setMobileOpen(false)}
          className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            active
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
              : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
          }`}
        >
          <span>{item.label}</span>
          {item.badge && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                active ? "bg-zinc-700 text-zinc-200" : "bg-zinc-100 text-zinc-500"
              }`}
            >
              {item.badge}
            </span>
          )}
        </Link>
      );
    });

  return (
    <>
      <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900 lg:hidden">
        <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">Navigation</span>
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls="admin-mobile-nav"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          {mobileOpen ? "Close Menu" : "Menu"}
        </button>
      </div>

      <aside
        id="admin-mobile-nav"
        className={`${
          mobileOpen ? "block" : "hidden"
        } w-full shrink-0 border-b border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 lg:block lg:w-60 lg:border-b-0 lg:border-r lg:min-h-[calc(100vh-65px)]`}
      >
        <nav aria-label="Admin navigation" className="space-y-6">
          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Catalog & Supply
            </p>
            <div className="space-y-1">{renderLinks(PRIMARY_NAV)}</div>
          </div>

          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Operations
            </p>
            <div className="space-y-1">{renderLinks(UPCOMING_NAV)}</div>
          </div>
        </nav>
      </aside>
    </>
  );
}
