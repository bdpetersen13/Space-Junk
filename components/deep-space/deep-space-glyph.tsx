export type DeepSpaceGlyphName =
  | "uplink"
  | "downlink"
  | "light-time"
  | "spacecraft"
  | "rover"
  | "exoplanet"
  | "telescope"
  | "milestone"
  | "day"
  | "night";

const paths: Record<DeepSpaceGlyphName, string> = {
  uplink: "M3 11.5c2.2 2.4 7.8 2.4 10 0M6 13.75 8 11.5l2 2.25M8 9.25V2.25m-2.5 2.5L8 2.25l2.5 2.5",
  downlink: "M3 11.5c2.2 2.4 7.8 2.4 10 0M6 13.75 8 11.5l2 2.25M8 2.25v7m-2.5-2.5L8 9.25l2.5-2.5",
  "light-time": "M6.5 3.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Zm0 2.25V8l1.75 1.25M11.5 6c1-.8 2 .8 3 0m-3 4c1-.8 2 .8 3 0",
  spacecraft: "M4 5.5c2.5-2.2 5.5-2.2 8 0M6.5 5.5h3v3h-3v-3ZM8 8.5v5.25M5 7l-2.75 1.5M11 7l2.75 1.5",
  rover: "M3.5 7.5h7.5v3H3.5v-3Zm6-3.25v3.25m-1.25-3.25h2.5M4.5 12.75a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm5.5 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  exoplanet: "M8 2.75a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5ZM1.75 8h12.5M10.25 8a1.5 1.5 0 1 0 0-.01",
  telescope: "m3 7.5 8.5-4 1.5 3-8.5 4-1.5-3Zm4.5.75L5 13.75m2.5-5.5 3 5.5",
  milestone: "M4 2.25v11.5M4 3h8l-2 2.75L12 8.5H4",
  day: "M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0-3v1.5m0 9V14M2 8h1.5m9 0H14M3.75 3.75l1 1m6.5 6.5 1 1m0-8.5-1 1m-6.5 6.5-1 1",
  night: "M10.75 2.75a5.25 5.25 0 1 0 2.5 9.25 4.25 4.25 0 0 1-2.5-9.25Z",
};

export function DeepSpaceGlyph({ name }: { name: DeepSpaceGlyphName }) {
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
