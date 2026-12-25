const paths = {
  station: "M6 3h4v10H6zM2 5h4v6H2zM10 5h4v6h-4zM2 8h4m4 0h4",
  payload: "M6 5h4v6H6zM1.5 4.5H4v7H1.5zM12 4.5h2.5v7H12zM4 8h2m4 0h2",
  "rocket-body": "M3 6h8a2 2 0 0 1 0 4H3l-1 1V5zM5 6v4",
  debris: "m2 5 3-2 2 4-4 1zm7 5 4-1 1 4-4 1zm1-7 4 2-2 2z",
  unknown: "M8 2h.1m4 1.8h.1m1.8 4.2h.1m-1.9 4.2h.1M8 14h.1m-4.3-1.8h.1M2 8h.1m1.7-4.2h.1",
  conjunction: "M2 3c5 0 6 10 12 10M2 13c5 0 6-10 12-10M8 8h.1",
  reentry: "M2 13h12M3 3c3 1 6 4 8 7m0-3v2m2 1h2",
  epoch: "M8 5v3l2 1m3-5A5.5 5.5 0 1 0 13 11M13 2v3h-3",
} as const;

export function OrbitGlyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none"
      stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
