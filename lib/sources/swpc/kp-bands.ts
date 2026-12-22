export type KpBand = "quiet" | "active" | "storm";
export type ScaleLevel = 0 | 1 | 2 | 3 | 4 | 5;

export const scaleWords = ["none", "minor", "moderate", "strong", "severe", "extreme"] as const;

export function kpBand(kp: number): KpBand {
  const rounded = Math.round(kp);
  if (rounded <= 3) return "quiet";
  return rounded === 4 ? "active" : "storm";
}

export function gLevel(kp: number): ScaleLevel {
  if (kpBand(kp) !== "storm") return 0;
  return (kp >= 9 ? 5 : Math.min(Math.round(kp) - 4, 4)) as ScaleLevel;
}

export function bandLabel(kp: number) {
  const level = gLevel(kp);
  if (level > 0) return `Storm · G${level} ${scaleWords[level]}`;
  return kpBand(kp) === "quiet" ? "Quiet" : "Active";
}

export function kpHeadline(kp: number, officialG: ScaleLevel | null) {
  const estimatedG = gLevel(kp);
  const condition = estimatedG > 0
    ? `Storm (G${estimatedG}${officialG !== null && estimatedG > officialG ? ", est." : ""})`
    : bandLabel(kp);
  return `Kp ${kp.toFixed(2)} · ${condition}`;
}
