"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { HemisphereControl, type Hemisphere } from "./hemisphere";
import styles from "./aurora.module.css";

export function AuroraFallback({
  frame, view, images, feedback,
}: {
  frame: { id: string; title: string; expandedHref: string };
  view: PanelView;
  images: Record<Hemisphere, string>;
  feedback: ReactNode;
}) {
  const [hemisphere, setHemisphere] = useState<Hemisphere>("North");
  const [imageStates, setImageStates] = useState<Partial<Record<Hemisphere, "ready" | "error">>>({});
  const state = imageStates[hemisphere] ?? "loading";
  return (
    <PanelFrame {...frame} state={state} view={view}>
      <div className={styles.fallback}>
        <HemisphereControl value={hemisphere} onSelect={setHemisphere} />
        {state === "error" ? (
          <p role="alert">The {hemisphere === "North" ? "northern" : "southern"} NOAA forecast image is unavailable.</p>
        ) : (
          <figure className={styles.fallbackFigure}>
            <Image
              key={images[hemisphere]}
              src={images[hemisphere]}
              width={512}
              height={512}
              unoptimized
              loading="eager"
              alt={`NOAA SWPC aurora forecast for the ${hemisphere === "North" ? "Northern" : "Southern"} Hemisphere`}
              onLoad={() => setImageStates((previous) => ({ ...previous, [hemisphere]: "ready" }))}
              onError={() => setImageStates((previous) => ({ ...previous, [hemisphere]: "error" }))}
            />
            <figcaption>{state === "loading" ? "Loading NOAA forecast image…" : "Image fallback · NOAA SWPC OVATION"}</figcaption>
          </figure>
        )}
      </div>
      {feedback}
    </PanelFrame>
  );
}
