const paths = {
  co2: "M5.2 7 4 6m6.8 3L12 10M5.2 7a3 3 0 1 0 5.6 2 3 3 0 0 0-5.6-2ZM1.5 4.5a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 0 0-3.6 0Zm9.4 7a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 0 0-3.6 0Z",
  thermometer: "M6 9V3a2 2 0 1 1 4 0v6a3 3 0 1 1-4 0Zm2-4v5m0 1h.01",
  "sea-ice": "M8 1v14M2 4.5l12 7m0-7-12 7M6 2l2 2 2-2m-4 12 2-2 2 2M2 7l3-1-.5-3m7 10-.5-3 3-1M4.5 13l.5-3-3-1m12-2-3-1 .5-3",
  terminator: "M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2Zm3.5 1.2C6 5.2 6 10.8 11.5 12.8",
  layers: "m1 5 7-4 7 4-7 4Zm0 3 7 4 7-4M1 11l7 4 7-4",
  epic: "M8 3a5 5 0 1 1 0 10A5 5 0 0 1 8 3ZM1 5V2h3m8 0h3v3m0 6v3h-3M4 14H1v-3",
} as const;

export function EarthGlyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none"
      stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
