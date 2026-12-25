import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { SPOTLIGHT_UPDATED_ON, spotlightManifest } from "./manifest";
import { SpotlightCarousel } from "./spotlight.client";
import styles from "./spotlight.module.css";

const frame = {
  id: "deep-space-spotlight",
  title: "Observatory Spotlight",
  expandedHref: "/panels/deep-space-spotlight?from=deep-space",
};

const orderedEntries = [...spotlightManifest].sort((a, b) =>
  b.releasedOn.localeCompare(a.releasedOn),
);

export function DeepSpaceSpotlightLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading Observatory Spotlight…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function DeepSpaceSpotlightPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const unoptimized = process.env.UPSTREAM_ALLOWLIST !== undefined;
  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <SpotlightCarousel
          entries={orderedEntries}
          updatedOn={SPOTLIGHT_UPDATED_ON}
          unoptimized={unoptimized}
        />
      </div>
    </PanelFrame>
  );
}
