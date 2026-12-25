import { SourceStamp } from "@/components/console/source-stamp";
import { StatusChip } from "@/components/console/status-chip";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { isConsoleSummaryStale, type ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";
import styles from "./overview.module.css";
import { SkyTilePassLine } from "./sky-tile-pass-line.client";

function compactHeadline(text: string) {
  const characters = Array.from(text);
  return characters.length <= 28 ? text : `${characters.slice(0, 27).join("")}…`;
}

export function ConsoleTile({ slug, name, result, emptyHeadline = "No data to display", errorHeadline, now }: {
  slug: ConsoleSummary["console"];
  name: string;
  result: PanelResult<ConsoleSummary>;
  emptyHeadline?: string;
  errorHeadline?: string;
  now: number;
}) {
  const summary = result.status === "ready" ? result.data : undefined;
  const stale = summary ? isConsoleSummaryStale(summary, now) : false;
  const headline = summary?.headline ?? (result.status === "error" ? errorHeadline ?? `${name} unavailable` : emptyHeadline);

  return (
    <PanelViewLink
      className={`panel ${styles.tile}`}
      href={summary?.href ?? `/consoles/${slug}`}
      aria-label={`${name} console: ${headline}`}
      data-panel={`overview-tile-${slug}`}
      data-state={result.status}
      data-freshness={stale ? "stale" : undefined}
      data-error-kind={result.status === "error" ? result.kind : undefined}
    >
      <div className="panel-header">
        <h2>{name}</h2>
        {summary && (
          <SourceStamp source={summary.source} observedAt={summary.observedAt ?? undefined}
            retrievedAt={summary.retrievedAt} stale={stale} />
        )}
      </div>
      <div className={styles.tileBody}>
        <p className={styles.tileHeadline}>
          {(stale || result.status === "error") && (
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor"
              strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d={stale ? "M4 2h8M4 14h8M5 2v3l3 3 3-3V2m0 12v-3L8 8l-3 3v3" : "M8 2.25 14.25 13.5H1.75L8 2.25ZM8 6.25v3.5m0 1.75v.25"} />
            </svg>
          )}
          {compactHeadline(headline)}
        </p>
        {slug === "sky" && summary?.lines[0] ? (
          <SkyTilePassLine defaultLine={summary.lines[0]} />
        ) : (
          summary?.lines.slice(0, 2).map((line, index) => <p key={index}>{line}</p>)
        )}
        {summary?.chips && summary.chips.length > 0 && (
          <div className={styles.chips}>
            {summary.chips.map((chip) => <StatusChip key={chip.label} {...chip} />)}
          </div>
        )}
        {result.status === "error" && <p className={styles.detail}>{result.detail}</p>}
      </div>
    </PanelViewLink>
  );
}
