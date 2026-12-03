import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buyers, lineBalanceOperations, lineBalanceSheets, orders, workers } from "@/lib/db/schema";
import { calculateLineMetrics } from "@/lib/line-balance-math";

export const DEFAULT_SHIFT_HOURS = 8;
export const DEFAULT_EFFICIENCY_FACTOR = 0.7;

/**
 * Everything /line-balance needs for one order. No pricing column is selected anywhere here.
 * Metrics are computed on the fly; a missing sheet falls back to defaults (created on first save).
 */
export async function getLineBalance(orderId: string) {
  const [order] = await db
    .select({
      id: orders.id,
      poNumber: orders.poNumber,
      styleCode: orders.styleCode,
      quantity: orders.quantity,
      status: orders.status,
      buyerName: buyers.name,
    })
    .from(orders)
    .leftJoin(buyers, eq(orders.buyerId, buyers.id))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) return null;

  const [sheet] = await db
    .select({
      id: lineBalanceSheets.id,
      shiftHours: lineBalanceSheets.workHoursPerDay,
      efficiencyFactor: lineBalanceSheets.efficiencyFactor,
    })
    .from(lineBalanceSheets)
    .where(eq(lineBalanceSheets.orderId, orderId))
    .limit(1);

  const shiftHours = sheet?.shiftHours ?? DEFAULT_SHIFT_HOURS;
  const efficiencyFactor = sheet?.efficiencyFactor ?? DEFAULT_EFFICIENCY_FACTOR;

  const ops = sheet
    ? await db
        .select({
          id: lineBalanceOperations.id,
          seq: lineBalanceOperations.seq,
          name: lineBalanceOperations.name,
          machineType: lineBalanceOperations.machineType,
          secondsPerPiece: lineBalanceOperations.secondsPerPiece,
          workerId: lineBalanceOperations.workerId,
          workerName: workers.name,
        })
        .from(lineBalanceOperations)
        .leftJoin(workers, eq(lineBalanceOperations.workerId, workers.id))
        .where(eq(lineBalanceOperations.sheetId, sheet.id))
        .orderBy(asc(lineBalanceOperations.seq), asc(lineBalanceOperations.name))
    : [];

  const operations = ops.map((op) => ({
    ...op,
    metrics: calculateLineMetrics(op.secondsPerPiece, shiftHours, efficiencyFactor, order.quantity),
  }));

  // Bottleneck = the operation that takes the most days to finish the order (first one on ties).
  let bottleneckId: string | null = null;
  let maxDays = 0;
  for (const op of operations) {
    if (op.metrics.daysFinish > maxDays) {
      maxDays = op.metrics.daysFinish;
      bottleneckId = op.id;
    }
  }

  return { order, shiftHours, efficiencyFactor, operations, bottleneckId };
}
