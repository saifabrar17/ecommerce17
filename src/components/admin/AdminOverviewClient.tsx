"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { OrderSource } from "@prisma/client";
import { formatBdt } from "@/lib/admin-utils";
import { ORDER_SOURCE_LABELS, type PnlRangePreset } from "@/lib/order-utils";
import { useToast } from "@/components/admin/ToastProvider";

interface PnlResponse {
  range: { preset: PnlRangePreset; from: string; to: string };
  actionCards: {
    pendingOrders: number;
    unansweredQuestions: number;
    openReturns: number;
    activeWarrantyClaims: number;
    lowStockVariants: number;
    preBooksInTransit: number;
  };
  pnl: {
    deliveredOrderCount: number;
    grossSalesRevenue: number;
    landedCogs: number;
    grossProfit: number;
    grossMarginPct: number;
    returnsWriteOff: number;
    operatingExpenses: number;
    netProfit: number;
  };
  channels: Array<{ source: OrderSource; orders: number; revenue: number }>;
}

export function AdminOverviewClient() {
  const { showToast } = useToast();
  const [range, setRange] = useState<PnlRangePreset>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<PnlResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(
    async (r: PnlRangePreset, f = "", t = "") => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ range: r });
        if (r === "custom" && f && t) {
          params.set("from", f);
          params.set("to", t);
        }
        const res = await fetch(`/api/admin/pnl?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) {
          showToast(json.error || "Failed to load P&L overview", "error");
          return;
        }
        setData(json);
        if (r !== "custom") {
          setFrom(json.range.from);
          setTo(json.range.to);
        }
      } catch {
        showToast("Network error loading dashboard", "error");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData("30d");
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const cards = data
    ? [
        {
          label: "Pending Confirmation",
          value: data.actionCards.pendingOrders,
          href: "/admin/orders",
          tone: data.actionCards.pendingOrders > 0 ? "text-amber-700 dark:text-amber-400" : "text-zinc-900 dark:text-zinc-100",
        },
        {
          label: "Unanswered Q&A",
          value: data.actionCards.unansweredQuestions,
          href: "/admin/community",
          tone: data.actionCards.unansweredQuestions > 0 ? "text-blue-700 dark:text-blue-400" : "text-zinc-900 dark:text-zinc-100",
        },
        {
          label: "Open Returns",
          value: data.actionCards.openReturns,
          href: "/admin/returns",
          tone: data.actionCards.openReturns > 0 ? "text-orange-700" : "text-zinc-900 dark:text-zinc-100",
        },
        {
          label: "Active Warranty Claims",
          value: data.actionCards.activeWarrantyClaims,
          href: "/admin/warranty",
          tone: data.actionCards.activeWarrantyClaims > 0 ? "text-indigo-700" : "text-zinc-900 dark:text-zinc-100",
        },
        {
          label: "Low / Out of Stock",
          value: data.actionCards.lowStockVariants,
          href: "/admin/products",
          tone: data.actionCards.lowStockVariants > 0 ? "text-red-700 dark:text-red-400" : "text-zinc-900 dark:text-zinc-100",
        },
        {
          label: "Pre-Books In Transit",
          value: data.actionCards.preBooksInTransit,
          href: "/admin/orders",
          tone: "text-zinc-900 dark:text-zinc-100",
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Admin Overview &amp; P&amp;L
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Daily action queue, real-time Profit &amp; Loss breakdown, and sales
            channel split.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/orders/new"
            className="rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            + Offline Order
          </Link>
          <Link
            href="/admin/expenses"
            className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            + Log Expense
          </Link>
          <Link
            href="/admin/products/new"
            className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            + Add Product
          </Link>
        </div>
      </div>

      {/* Action Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {loading && !data
          ? Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800"
              />
            ))
          : cards.map((card) => (
              <Link
                key={card.label}
                href={card.href}
                className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {card.label}
                </p>
                <p className={`mt-2 font-mono text-2xl font-bold ${card.tone}`}>
                  {card.value}
                </p>
              </Link>
            ))}
      </div>

      {/* Date Range Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "today", label: "Today" },
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "custom", label: "Custom" },
            ] as Array<{ id: PnlRangePreset; label: string }>
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                setRange(btn.id);
                if (btn.id !== "custom") {
                  void loadData(btn.id);
                }
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                range === btn.id
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {range === "custom" && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-zinc-300 px-2.5 py-1.5 dark:border-zinc-700"
            />
            <span className="text-zinc-400 dark:text-zinc-500">to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-zinc-300 px-2.5 py-1.5 dark:border-zinc-700"
            />
            <button
              type="button"
              onClick={() => loadData("custom", from, to)}
              className="rounded-lg bg-zinc-900 px-3 py-1.5 font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Apply
            </button>
          </div>
        )}
      </div>

      {/* P&L Flow & Channel Split */}
      {data && (
        <div className="grid min-w-0 gap-5 lg:grid-cols-12">
          <section className="min-w-0 space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Profit &amp; Loss (P&amp;L) Breakdown
              </h2>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {data.pnl.deliveredOrderCount} delivered order(s)
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-800/60">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Gross Sales Revenue (Delivered)
                </span>
                <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                  {formatBdt(data.pnl.grossSalesRevenue)}
                </span>
              </div>

              <div className="flex items-center justify-between px-4 py-2 text-zinc-600 dark:text-zinc-400">
                <span>&minus; Landed COGS (from OrderItem)</span>
                <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                  &minus;{formatBdt(data.pnl.landedCogs)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-800/60 dark:bg-emerald-950/50">
                <div>
                  <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Gross Profit
                  </span>
                  <span className="ml-2 rounded bg-emerald-100 px-2 py-0.5 font-mono text-xs font-bold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                    {data.pnl.grossMarginPct}% Margin
                  </span>
                </div>
                <span className="font-mono font-bold text-emerald-900 dark:text-emerald-200">
                  {formatBdt(data.pnl.grossProfit)}
                </span>
              </div>

              <div className="flex items-center justify-between px-4 py-2 text-zinc-600 dark:text-zinc-400">
                <span>&minus; Returns &amp; Damaged Write-offs</span>
                <span className="font-mono font-semibold text-red-700 dark:text-red-400">
                  &minus;{formatBdt(data.pnl.returnsWriteOff)}
                </span>
              </div>

              <div className="flex items-center justify-between px-4 py-2 text-zinc-600 dark:text-zinc-400">
                <span>&minus; Operating Expenses (BusinessExpense)</span>
                <span className="font-mono font-semibold text-red-700 dark:text-red-400">
                  &minus;{formatBdt(data.pnl.operatingExpenses)}
                </span>
              </div>

              <div
                className={`flex items-center justify-between rounded-xl border px-4 py-4 ${
                  data.pnl.netProfit >= 0
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-red-300 bg-red-600 text-white dark:border-red-700/60"
                }`}
              >
                <span className="text-base font-bold">Net Profit (BDT)</span>
                <span className="font-mono text-xl font-bold">
                  {formatBdt(data.pnl.netProfit)}
                </span>
              </div>
            </div>
          </section>

          <section className="min-w-0 space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Channel Split (Delivered)
            </h2>

            <div className="space-y-3">
              {data.channels.map((ch) => {
                const pct =
                  data.pnl.grossSalesRevenue > 0
                    ? Math.round((ch.revenue / data.pnl.grossSalesRevenue) * 100)
                    : 0;
                return (
                  <div key={ch.source} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {ORDER_SOURCE_LABELS[ch.source]}{" "}
                        <span className="font-normal text-zinc-500 dark:text-zinc-400">
                          ({ch.orders} orders)
                        </span>
                      </span>
                      <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {formatBdt(ch.revenue)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-zinc-900 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
