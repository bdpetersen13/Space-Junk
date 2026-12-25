"use client";

import Image from "next/image";
import { useState } from "react";
import type { SpotlightEntry } from "@/app/panels/deep-space-spotlight/manifest";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { FirstLightChip } from "@/components/deep-space/deep-space-chip";
import styles from "./overview.module.css";

export function SpotlightTeaser({
  entry,
  unoptimized = false,
}: {
  entry: SpotlightEntry;
  unoptimized?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const imageSrc = entry.media.kind === "image" && !failed ? entry.media.src : null;

  return (
    <PanelViewLink
      className={`panel ${styles.tile} ${styles.spotlightTeaser}`}
      href="/panels/deep-space-spotlight"
      aria-label={`Observatory Spotlight: ${entry.title}`}
      data-panel="overview-spotlight-teaser"
      data-state="ready"
    >
      <div className="panel-header">
        <h2>Spotlight</h2>
        <FirstLightChip />
      </div>
      <div className={styles.teaserBody}>
        <div className={styles.teaserThumb}>
          {imageSrc ? (
            <Image
              src={imageSrc}
              alt=""
              width={320}
              height={180}
              unoptimized={unoptimized}
              className={styles.teaserImage}
              onError={() => setFailed(true)}
            />
          ) : (
            <Image
              src="/assets/mission-patches/observatory-spotlight.webp"
              alt=""
              width={56}
              height={56}
              unoptimized
            />
          )}
        </div>
        <div className={styles.teaserCopy}>
          <p className={styles.teaserTitle}>{entry.title}</p>
          <p className={styles.teaserMission}>{entry.mission}</p>
        </div>
      </div>
    </PanelViewLink>
  );
}
