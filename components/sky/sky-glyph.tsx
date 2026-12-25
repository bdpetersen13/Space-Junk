import { buildMoonPhaseLitPath } from "@/lib/sources/sky/tonight";

export type SkyGlyphName =
  | "location"
  | "pass"
  | "visible"
  | "eclipsed"
  | "compass"
  | "planet"
  | "meteor"
  | "eclipse"
  | "twilight";

export function SkyGlyph({ name, className }: { name: SkyGlyphName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "location" && (
        <>
          <path d="M8 14.2s4.4-4.2 4.4-7.8a4.4 4.4 0 1 0-8.8 0c0 3.6 4.4 7.8 4.4 7.8Z" />
          <circle cx="8" cy="6.4" r="1.5" />
        </>
      )}
      {name === "pass" && (
        <>
          <path d="M2 12.2a7.2 7.2 0 0 1 12 0" strokeDasharray="2.2 2.2" />
          <circle cx="8" cy="6.4" r="1.8" fill="currentColor" stroke="none" />
        </>
      )}
      {name === "visible" && (
        <>
          <path d="M1.6 8s2.4-4.2 6.4-4.2S14.4 8 14.4 8 12 12.2 8 12.2 1.6 8 1.6 8Z" />
          <circle cx="8" cy="8" r="1.8" />
        </>
      )}
      {name === "eclipsed" && (
        <>
          <path d="M1.6 8s2.4-4.2 6.4-4.2S14.4 8 14.4 8 12 12.2 8 12.2 1.6 8 1.6 8Z" />
          <path d="M3 13 13 3" />
        </>
      )}
      {name === "compass" && (
        <>
          <circle cx="8" cy="8" r="5.8" />
          <path d="m6.4 9.6 1-3.2 3.2-1-1 3.2-3.2 1Z" />
        </>
      )}
      {name === "planet" && (
        <>
          <circle cx="8" cy="8" r="3.2" />
          <ellipse cx="8" cy="8" rx="6.5" ry="2.2" transform="rotate(-24 8 8)" />
        </>
      )}
      {name === "meteor" && (
        <>
          <circle cx="4.2" cy="11.8" r="1.9" fill="currentColor" stroke="none" />
          <path d="M6.2 9.8 13.8 2.2M5.2 7.8 10.6 2.4M8.2 10.8 13.6 5.4" />
        </>
      )}
      {name === "eclipse" && (
        <>
          <circle cx="6.8" cy="8" r="4.4" />
          <circle cx="9.6" cy="8" r="4.4" />
        </>
      )}
      {name === "twilight" && (
        <>
          <path d="M2 9.5h12" strokeDasharray="2.2 2.2" />
          <path d="M4.8 9.5a3.2 3.2 0 0 1 6.4 0" />
        </>
      )}
    </svg>
  );
}

export function MoonPhaseGlyph({
  phaseAngleDeg,
  size = 16,
  className,
}: {
  phaseAngleDeg: number;
  size?: number;
  className?: string;
}) {
  const litPath = buildMoonPhaseLitPath(phaseAngleDeg, 8, 8, 6);
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
    >
      <circle cx="8" cy="8" r="6" fill="#0A181E" stroke="currentColor" strokeWidth="1.3" />
      {litPath && <path d={litPath} fill="#E5EFF1" />}
    </svg>
  );
}
