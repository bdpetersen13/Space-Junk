import { Suspense } from "react";
import { spotlightManifest } from "@/app/panels/deep-space-spotlight/manifest";
import { consoles } from "@/lib/consoles";
import { ConsoleTile } from "./console-tile";
import { SpotlightTeaser } from "./spotlight-teaser.client";
import { tiles, type ConsoleTileEntry } from "./tiles";
import styles from "./overview.module.css";

const latestSpotlight = [...spotlightManifest].sort((a, b) =>
  b.releasedOn.localeCompare(a.releasedOn),
)[0];

async function Tile({ entry, name, now }: { entry: ConsoleTileEntry; name: string; now: number }) {
  return (
    <ConsoleTile slug={entry.slug} name={name} result={await entry.getSummary()}
      emptyHeadline={entry.emptyHeadline} errorHeadline={entry.errorHeadline} now={now} />
  );
}

export function OverviewTiles({ now }: { now: number }) {
  const entries = consoles.flatMap<{ entry: ConsoleTileEntry; name: string }>(({ slug, name, shipped }) => {
    if (!shipped) return [];
    const entry = tiles.find((tile) => tile.slug === slug);
    return entry ? [{ entry, name }] : [];
  });
  if (entries.length === 0) return null;

  const deepSpaceShipped = consoles.some(({ slug, shipped }) => slug === "deep-space" && shipped);
  const unoptimized = process.env.UPSTREAM_ALLOWLIST !== undefined;

  return (
    <section aria-label="Console summaries" className={styles.tiles}>
      {entries.map(({ entry, name }) => (
        <Suspense key={entry.slug} fallback={null}>
          <Tile entry={entry} name={name} now={now} />
        </Suspense>
      ))}
      {deepSpaceShipped && latestSpotlight && (
        <SpotlightTeaser entry={latestSpotlight} unoptimized={unoptimized} />
      )}
    </section>
  );
}
