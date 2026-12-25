export type LaunchesGlyphName =
  | "rocket"
  | "capsule"
  | "astronaut"
  | "spacewalk"
  | "docking"
  | "relocation"
  | "flyby"
  | "webcast"
  | "weather";

const paths: Record<LaunchesGlyphName, string> = {
  rocket: "M8 1.75c2.2 2.2 2.75 5.1 2.75 8.5H5.25c0-3.4.55-6.3 2.75-8.5ZM5.25 8.5l-2 2.75 2-.75m5.5-2 2 2.75-2-.75M6.75 12.5 8 14.5l1.25-2M8 6h.01",
  capsule: "M5.5 3.25h5l2.25 7.5H3.25l2.25-7.5Zm-2.25 7.5c1.5 1.75 8 1.75 9.5 0M6.75 6.5h2.5",
  astronaut: "M8 2.25a4.5 4.5 0 0 1 4.5 4.5v2a3 3 0 0 1-3 3h-3a3 3 0 0 1-3-3v-2A4.5 4.5 0 0 1 8 2.25Zm-2.5 3.5h5v2.25a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V5.75ZM4.5 13.75c1-1.25 2.2-2 3.5-2s2.5.75 3.5 2",
  spacewalk: "M10.5 3.75a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-1.5 2 2.5 1.5 2-1.25M9 5.75l-1.5 3.5 2.5 2 .75 3M7.5 9.25l-2.5 1.5-1 2.5M2 4.5c2 0 3.5 2.5 5.5 2.5",
  docking: "M8 5.25a2.75 2.75 0 1 0 0 5.5 2.75 2.75 0 0 0 0-5.5ZM1.75 8h3m6.5 0h3M3.5 6.5 5 8 3.5 9.5m9-3L11 8l1.5 1.5",
  relocation: "M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm4.75.25A5.25 5.25 0 0 0 3.5 5.25M3.25 2.75v2.75H6",
  flyby: "M6.25 9.75a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 13.25c3.5.5 8.5-1.5 11.75-8.5m-2.5-.25h2.5v2.5",
  webcast: "M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2ZM6.75 5.75 10.5 8l-3.75 2.25v-4.5Z",
  weather: "M5.25 12.5h6a2.75 2.75 0 0 0 .35-5.48A3.75 3.75 0 0 0 4.3 6.2a2.75 2.75 0 0 0 .95 6.3Z",
};

export function eventTypeGlyphName(typeName: string): LaunchesGlyphName {
  const lower = typeName.toLowerCase();
  if (lower.includes("dock")) return "docking";
  if (lower.includes("relocat")) return "relocation";
  if (lower.includes("eva") || lower.includes("spacewalk")) return "spacewalk";
  if (lower.includes("flyby")) return "flyby";
  if (lower.includes("landing") || lower.includes("splashdown") || lower.includes("reentry")) return "capsule";
  if (lower.includes("crew")) return "astronaut";
  return "rocket";
}

export function LaunchesGlyph({ name }: { name: LaunchesGlyphName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
