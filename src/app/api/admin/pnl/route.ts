import { NextResponse } from "next/server";
import type { OrderSource } from "@prisma/client";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { parsePnlDateRange } from "@/lib/order-utils";

export async function GET(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const { preset, startDate, endDate, fromStr, toStr } = parsePnlDateRange(
      searchParams.get("range") ?? undefined,
      searchParams.get("from") ?? undefined,
      searchParams.get("to") ?? undefined
    );

    const [
      pendingOrders,
      unansweredQuestions,
      openReturns,
      activeWarrantyClaims,
      lowStockVariants,
      preBooksInTransit,
      deliveredOrders,
      returnsInRange,
      expensesInRange,
    ] = await Promise.all([
      db.order.count({ where: { status: "PENDING_CONFIRMATION" } }),
      db.productQuestion.count({ where: { isPublished: false } }),
      db.orderReturn.count({
        where: { status: { in: ["REQUESTED", "APPROVED", "RECEIVED"] } },
      }),
      db.warrantyClaim.count({
        where: { claimStatus: { in: ["OPEN", "DIAGNOSING", "SENT_FOR_REPAIR"] } },
      }),
      db.productVariant.count({ where: { stockQty: { lte: 2 } } }),
      db.order.count({
        where: {
          orderType: { in: ["PRE_BOOK", "MIXED"] },
          status: { in: ["SOURCING_CHINA", "IN_TRANSIT"] },
        },
      }),
      db.order.findMany({
        where: {
          status: "DELIVERED",
          updatedAt: { gte: startDate, lte: endDate },
        },
        select: {
          id: true,
          source: true,
          grandTotal: true,
          items: {
            select: {
              quantity: true,
              unitLandedCostBdt: true,
            },
          },
        },
      }),
      db.orderReturn.findMany({
        where: {
          createdAt: { gte: startDate, lte: endDate },
          status: { not: "REJECTED" },
        },
        select: {
          condition: true,
          restocked: true,
          refundAmountBdt: true,
          items: {
            select: {
              quantity: true,
              orderItem: {
                select: { unitLandedCostBdt: true },
              },
            },
          },
        },
      }),
      db.businessExpense.findMany({
        where: {
          expenseDate: { gte: startDate, lte: endDate },
        },
        select: {
          amountBdt: true,
          category: true,
        },
      }),
    ]);

    let grossSalesRevenue = 0;
    let landedCogs = 0;

    const channelMap: Record<OrderSource, { orders: number; revenue: number }> = {
      WEBSITE: { orders: 0, revenue: 0 },
      FACEBOOK: { orders: 0, revenue: 0 },
      WHATSAPP: { orders: 0, revenue: 0 },
      WALK_IN: { orders: 0, revenue: 0 },
    };

    for (const order of deliveredOrders) {
      grossSalesRevenue += order.grandTotal;
      channelMap[order.source].orders += 1;
      channelMap[order.source].revenue += order.grandTotal;

      for (const item of order.items) {
        landedCogs += item.unitLandedCostBdt * item.quantity;
      }
    }

    const grossProfit = grossSalesRevenue - landedCogs;
    const grossMarginPct =
      grossSalesRevenue > 0
        ? Number(((grossProfit / grossSalesRevenue) * 100).toFixed(1))
        : 0;

    let returnsWriteOff = 0;
    for (const ret of returnsInRange) {
      returnsWriteOff += ret.refundAmountBdt;
      if (!ret.restocked && (ret.condition === "DEFECTIVE" || ret.condition === "DAMAGED")) {
        for (const it of ret.items) {
          returnsWriteOff += it.orderItem.unitLandedCostBdt * it.quantity;
        }
      }
    }

    const operatingExpenses = expensesInRange.reduce((s, e) => s + e.amountBdt, 0);
    const netProfit = grossProfit - returnsWriteOff - operatingExpenses;

    return NextResponse.json({
      range: { preset, from: fromStr, to: toStr },
      actionCards: {
        pendingOrders,
        unansweredQuestions,
        openReturns,
        activeWarrantyClaims,
        lowStockVariants,
        preBooksInTransit,
      },
      pnl: {
        deliveredOrderCount: deliveredOrders.length,
        grossSalesRevenue,
        landedCogs,
        grossProfit,
        grossMarginPct,
        returnsWriteOff,
        operatingExpenses,
        netProfit,
      },
      channels: (Object.keys(channelMap) as OrderSource[]).map((source) => ({
        source,
        orders: channelMap[source].orders,
        revenue: channelMap[source].revenue,
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to compute P&L dashboard.");
  }
}
