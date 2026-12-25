import { expect, test } from "@playwright/test";
import { bandLabel, gLevel, kpBand } from "@/lib/sources/swpc/kp-bands";

for (const [kp, band, level, label] of [
  [3.33, "quiet", 0, "Quiet"], [3.67, "active", 0, "Active"], [4.33, "active", 0, "Active"],
  [4.67, "storm", 1, "Storm · G1 minor"], [5.33, "storm", 1, "Storm · G1 minor"],
  [6, "storm", 2, "Storm · G2 moderate"], [8.67, "storm", 4, "Storm · G4 severe"],
  [9, "storm", 5, "Storm · G5 extreme"],
] as const) {
  test(`maps Kp ${kp} to ${label}`, () => {
    expect(kpBand(kp)).toBe(band);
    expect(gLevel(kp)).toBe(level);
    expect(bandLabel(kp)).toBe(label);
  });
}
