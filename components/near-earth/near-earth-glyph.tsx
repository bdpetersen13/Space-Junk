export type NearEarthGlyphName =
  | "asteroid"
  | "lunar-distance"
  | "palermo"
  | "discovery"
  | "fireball"
  | "countdown";

export function NearEarthGlyph({ name, className }: { name: NearEarthGlyphName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "asteroid" && (
        <>
          <path d="M5.2 2.4 10.6 2l3.1 3.3-.8 5.2-4.2 3.3-4.9-1.2-1.8-4.5Z" />
          <circle cx="9.4" cy="7.2" r="1.1" fill="currentColor" stroke="none" />
        </>
      )}
      {name === "lunar-distance" && (
        <>
          <circle cx="3.5" cy="8" r="2" />
          <circle cx="13" cy="8" r="1.1" fill="currentColor" stroke="none" />
          <path d="M6.5 8h4.8M6.5 6.3v3.4M11.3 6.3v3.4" />
        </>
      )}
      {name === "palermo" && (
        <>
          <path d="M2.2 12a5.8 5.8 0 0 1 11.6 0" />
          <path d="M8 12 10.6 7.4" />
          <circle cx="8" cy="12" r="1.1" fill="currentColor" stroke="none" />
        </>
      )}
      {name === "discovery" && (
        <>
          <path d="M4.2 4.4 8.2 4l2.3 2.5-.6 3.9-3.2 2.4-3.7-.9-1.2-3.4Z" />
          <path d="M12.5 1.8v3.2M10.9 3.4h3.2" />
        </>
      )}
      {name === "fireball" && (
        <>
          <circle cx="4.2" cy="11.8" r="1.9" fill="currentColor" stroke="none" />
          <path d="M6.2 9.8 13.8 2.2M5.2 7.8 10.6 2.4M8.2 10.8 13.6 5.4" />
        </>
      )}
      {name === "countdown" && (
        <>
          <rect x="2.4" y="3.2" width="11.2" height="10.4" rx="1.8" />
          <path d="M5.2 1.8v2.4M10.8 1.8v2.4M2.4 6.4h11.2" />
          <circle cx="8" cy="10" r="1.5" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}
