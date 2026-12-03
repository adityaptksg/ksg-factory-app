import "server-only";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { buyers, orders, ORDER_STATUS } from "@/lib/db/schema";

/**
 * cmtRate and the derived totalValue are SENSITIVE. They are only selected when
 * includePricing is true, so a supervisor's RSC payload never contains them.
 */
export async function listOrders(includePricing: boolean) {
  const base = {
    id: orders.id,
    poNumber: orders.poNumber,
    buyerId: orders.buyerId,
    buyerName: buyers.name,
    styleCode: orders.styleCode,
    quantity: orders.quantity,
    isFabricReceived: orders.isFabricReceived,
    deadline: orders.deadline,
    status: orders.status,
    createdAt: orders.createdAt,
  };
  const cols = includePricing
    ? {
        ...base,
        cmtRate: orders.cmtRate,
        totalValue: sql<number | null>`(${orders.quantity} * ${orders.cmtRate})`,
      }
    : base;

  return db
    .select(cols)
    .from(orders)
    .leftJoin(buyers, eq(orders.buyerId, buyers.id))
    .orderBy(desc(orders.createdAt), asc(orders.poNumber));
}

export const ACTIVE_ORDER_STATUS = ORDER_STATUS.filter((s) => s !== "DELIVERED");

/** Order picker for /line-balance. Never selects pricing. */
export async function listActiveOrderOptions() {
  return db
    .select({
      id: orders.id,
      poNumber: orders.poNumber,
      styleCode: orders.styleCode,
      buyerName: buyers.name,
    })
    .from(orders)
    .leftJoin(buyers, eq(orders.buyerId, buyers.id))
    .where(inArray(orders.status, ACTIVE_ORDER_STATUS))
    .orderBy(desc(orders.createdAt), asc(orders.poNumber));
}
