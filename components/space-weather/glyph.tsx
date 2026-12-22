const paths = {
  flare: "M10 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm0-4 2-2m.5 5H15M8 3V1",
  cme: "M7.5 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 2c3 1 5 3 5 6s-2 5-5 6",
  "solar-wind": "M2 4h8m-8 4h12M2 12h8",
  bz: "M8 1v13m-3-3 3 3 3-3M4 5h8",
  aurora: "M2 13h12M4 10c3-3-1-4 2-8m2 8c3-3-1-4 2-8",
  "scale-r": "M2 8a6 6 0 0 1 8-5m-4 5a2.5 2.5 0 0 1 3-2m-5 2a4 4 0 0 1 5.5-3.5M8 8h.01",
  "scale-s": "M3 12h.01M5.5 9.5h.01M8 7h.01m2.5-2.5h.01M13 2h.01",
  "scale-g": "M8 2C1 4 1 12 8 14m0-12c7 2 7 10 0 12M8 2v12",
} as const;

export function SpaceWeatherGlyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
