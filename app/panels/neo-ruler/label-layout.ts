export const RULER_LANES = 6;

type Label = { x: number; width: number };
export type PlacedLabel = { lane: number; left: number };

const GAP = 6;
const CLEARANCE = 2;
const lanes = Array.from({ length: RULER_LANES }, (_, lane) => lane);

/**
 * Fits labels above the ruler without overlap. Earlier labels win; one that
 * doesn't fit gets null and stays hidden until its dot is hovered or focused.
 * Positions are pixels from the start of the track; labels must lie between
 * `min` and `max`. Lane 0 sits closest to the track.
 *
 * Crowded dots form a staircase: labels ending at their dot climb away from the
 * track, then labels starting at their dot step back down, so no stem crosses
 * another label.
 */
export function placeLabels(labels: readonly Label[], min: number, max: number): (PlacedLabel | null)[] {
  const placed: { lane: number; left: number; right: number; x: number }[] = [];

  return labels.map(({ x, width }, index) => {
    function place(left: number, lane: number) {
      const right = left + width;
      if (left < min || right > max) return null;
      const clear = placed.every((other) => {
        if (other.lane === lane) return right + GAP <= other.left || left >= other.right + GAP;
        return other.lane > lane
          ? other.x < left - CLEARANCE || other.x > right + CLEARANCE
          : x < other.left - CLEARANCE || x > other.right + CLEARANCE;
      });
      if (!clear) return null;
      placed.push({ lane, left, right, x });
      return { lane, left };
    }

    // Center the label only when it hides no other dot's stem.
    const center = x - width / 2;
    const alone = labels.every((other, position) => position === index ||
      other.x < center - CLEARANCE || other.x > center + width + CLEARANCE);
    if (alone) {
      const label = place(center, 0);
      if (label) return label;
    }
    for (const lane of lanes) {
      const label = place(x - width + 1, lane);
      if (label) return label;
    }
    for (const lane of [...lanes].reverse()) {
      const label = place(x - 1, lane);
      if (label) return label;
    }
    return null;
  });
}
