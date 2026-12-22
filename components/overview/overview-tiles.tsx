import { Suspense } from "react";
import { consoles } from "@/lib/consoles";
import { ConsoleTile } from "./console-tile";
import { tiles, type ConsoleTileEntry } from "./tiles";
import styles from "./overview.module.css";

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

  return (
    <section aria-label="Console summaries" className={styles.tiles}>
      {entries.map(({ entry, name }) => (
        <Suspense key={entry.slug} fallback={null}>
          <Tile entry={entry} name={name} now={now} />
        </Suspense>
      ))}
    </section>
  );
}
