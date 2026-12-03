/** Pure capacity math for line balancing. Client-safe; results are never stored. */
export type LineMetrics = { pcsPerHour: number; ttlOutput: number; targetOp: number; daysFinish: number };

export function calculateLineMetrics(
  timeSeconds: number,
  shiftHours: number,
  efficiencyFactor: number,
  orderQty: number,
): LineMetrics {
  if (!timeSeconds || timeSeconds <= 0) return { pcsPerHour: 0, ttlOutput: 0, targetOp: 0, daysFinish: 0 };
  const pcsPerHour = 3600 / timeSeconds;
  const ttlOutput = pcsPerHour * shiftHours;
  const targetOp = ttlOutput * efficiencyFactor;
  // Guard against shiftHours/efficiency of 0, which would make this Infinity.
  const daysFinish = targetOp > 0 ? orderQty / targetOp : 0;

  return {
    pcsPerHour: Number(pcsPerHour.toFixed(2)),
    ttlOutput: Number(ttlOutput.toFixed(2)),
    targetOp: Number(targetOp.toFixed(2)),
    daysFinish: Number(daysFinish.toFixed(2)),
  };
}
