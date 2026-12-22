import type { ReactNode } from "react";

type Trace = {
  heights: readonly (number | null)[];
  className?: string;
};

function segments(heights: Trace["heights"], width: number) {
  const result: { x: number; y: number }[][] = [];
  let segment: { x: number; y: number }[] = [];
  for (const [index, y] of heights.entries()) {
    if (y === null) {
      if (segment.length) result.push(segment);
      segment = [];
    } else {
      segment.push({ x: (index + 0.5) * width / heights.length, y });
    }
  }
  if (segment.length) result.push(segment);
  return result;
}

export function Sparkline({ traces, width, height, summary, children }: {
  traces: Trace[];
  width: number;
  height: number;
  summary: string;
  children?: ReactNode;
}) {
  return (
    <>
      <span className="sr-only" aria-hidden="true">{summary}</span>
      <svg role="img" aria-label={summary} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        {children}
        {traces.map(({ heights, className }, index) => (
          <g key={index} className={className}>
            {segments(heights, width).map((points) => points.length === 1 ? (
              <circle key={points[0].x} cx={points[0].x} cy={points[0].y} r={2} />
            ) : (
              <polyline key={points[0].x} points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
                vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        ))}
      </svg>
    </>
  );
}
