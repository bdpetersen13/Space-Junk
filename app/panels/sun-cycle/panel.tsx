import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { getCycleObserved, getCyclePredicted, getRegions } from "@/lib/server/sources/swpc-conditions";
import type { SolarRegion } from "@/lib/sources/swpc/cycle";
import { retrySolarCycle, retrySolarRegions } from "./actions";
import { CycleChart } from "./cycle-chart";
import styles from "./cycle.module.css";

const frame = { id: "sun-cycle", title: "Solar Cycle 25", expandedHref: "/panels/sun-cycle?from=sun" };
const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const valueLabel = new Intl.NumberFormat("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function RegionsTable({ date, regions }: { date: string; regions: SolarRegion[] }) {
  return (
    <div className={styles.tableScroll} role="region" aria-label="Numbered solar regions" tabIndex={0}>
      <table className={styles.regions}>
        <caption>Numbered regions · <time dateTime={date}>{dateLabel.format(new Date(date))} UTC</time></caption>
        <thead>
          <tr>
            <th scope="col">Region</th>
            <th scope="col">Location</th>
            <th scope="col"><abbr title="C-class flares">C</abbr></th>
            <th scope="col"><abbr title="M-class flares">M</abbr></th>
            <th scope="col"><abbr title="X-class flares">X</abbr></th>
            <th scope="col">Magnetic class</th>
          </tr>
        </thead>
        <tbody>
          {regions.map(({ region, location, c, m, x, magneticClass }) => (
            <tr key={region}>
              <th scope="row">{region}</th>
              <td>{location ?? "—"}</td>
              <td>{c ?? "—"}</td>
              <td>{m ?? "—"}</td>
              <td>{x ?? "—"}</td>
              <td>{magneticClass ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SunCycleLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading solar cycle data…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function SunCyclePanel({ view = "dashboard" }: { now: Date; view?: PanelView }) {
  const [observed, predicted, regions] = await Promise.all([getCycleObserved(), getCyclePredicted(), getRegions()]);
  const headingLevel = view === "expanded" ? 2 : 3;

  const regionContent = regions.status === "error" ? (
    <PanelState state="error" title="Solar regions unavailable" error={regions} headingLevel={headingLevel}>
      <form action={retrySolarRegions}><RetryButton nextAttemptAt={regions.retryAt} /></form>
    </PanelState>
  ) : regions.data.date ? (
    <RegionsTable date={regions.data.date} regions={regions.data.regions} />
  ) : <p className={styles.muted}>No numbered regions reported.</p>;

  if (observed.status === "error" || predicted.status === "error") {
    const primary = observed.status === "error" ? observed : predicted;
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <div className={styles.body}>
          {primary.status === "error" && (
            <PanelState state="error" title="Solar cycle data unavailable" error={primary} headingLevel={headingLevel}>
              {observed.status === "error" && predicted.status === "error" && (
                <p role="alert" data-error-kind={predicted.kind}>{predicted.detail}</p>
              )}
              <form action={retrySolarCycle}><RetryButton nextAttemptAt={primary.retryAt} /></form>
            </PanelState>
          )}
          {regionContent}
        </div>
      </PanelFrame>
    );
  }

  const latest = observed.data.findLast(({ value }) => value !== null)!;
  const next = predicted.data.find(({ month, median }) => month > latest.month && median !== null);
  const headline = `Sunspot number (${monthLabel.format(new Date(latest.month))}): ${valueLabel.format(latest.value!)}`;
  const outlook = next ? `Predicted for ${monthLabel.format(new Date(next.month))}: ${valueLabel.format(next.median!)}` : null;
  const summary = outlook ? `${headline} · ${outlook}` : headline;

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <p>{headline}{outlook && <> · {outlook}</>}</p>
        <CycleChart observed={observed.data} predicted={predicted.data} summary={summary} />
        {regionContent}
        <SourceStamp source="NOAA SWPC" retrievedAt={Math.min(observed.retrievedAt, predicted.retrievedAt)} />
      </div>
    </PanelFrame>
  );
}
