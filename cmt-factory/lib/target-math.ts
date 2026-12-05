/**
 * Daily target output for one operation. Client-safe; never stored.
 * Same formula as TARGET O/P in lib/line-balance-math.ts, so /production and /line-balance agree.
 */
export function calculateTargetOutput(secondsPerPiece: number, shiftHours: number, efficiencyFactor: number) {
  if (!secondsPerPiece || secondsPerPiece <= 0) return 0;
  const ttlOutput = (3600 / secondsPerPiece) * shiftHours;
  return Number((ttlOutput * efficiencyFactor).toFixed(2));
}

/** Good qty as a percentage of target, or null when there is no target to compare with. */
export function percentAchieved(good: number, target: number | null): number | null {
  if (target == null || target <= 0) return null;
  return Number(((good / target) * 100).toFixed(1));
}
