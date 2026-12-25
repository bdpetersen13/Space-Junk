import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { DeepSpaceGlyph } from "@/components/deep-space/deep-space-glyph";
import { getExoplanetCensus } from "@/lib/server/sources/exoplanets";
import { retryExoplanets } from "./actions";
import styles from "./exoplanets.module.css";

const frame = {
  id: "deep-space-exoplanets",
  title: "Exoplanet Census",
  expandedHref: "/panels/deep-space-exoplanets?from=deep-space",
};

export function DeepSpaceExoplanetsLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading exoplanet census…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function DeepSpaceExoplanetsPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const result = await getExoplanetCensus();
  const headingLevel = view === "expanded" ? 2 : 3;

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          title="Exoplanet census unavailable"
          headingLevel={headingLevel}
          error={result}
        >
          <form action={retryExoplanets}>
            <RetryButton nextAttemptAt={result.nextAttemptAt ?? result.retryAt} />
          </form>
        </PanelState>
      </PanelFrame>
    );
  }

  if (result.status === "empty") {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <PanelState
          state="empty"
          title="No confirmed exoplanets returned"
          detail="NASA Exoplanet Archive returned zero composite planet records."
          headingLevel={headingLevel}
        />
      </PanelFrame>
    );
  }

  const { total, methods, years, yearsError } = result.data;
  const maxMethodCount = Math.max(1, ...methods.map((m) => m.count));
  const visibleMethods = view === "expanded" ? methods : methods.slice(0, 7);
  const latestYear = years && years.length > 0 ? years[0] : null;
  const priorYears = years && years.length > 1 ? years.slice(1, 3) : [];

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <div className={styles.content}>
          <div className={styles.heroStat}>
            <p className={styles.bigCount}>
              <DeepSpaceGlyph name="exoplanet" />
              <strong>{total.toLocaleString("en-US")}</strong>
              <span>confirmed exoplanets</span>
            </p>
            {latestYear && (
              <p className={styles.yearlyLine}>
                Discovered in {latestYear.year} so far: <strong>{latestYear.count.toLocaleString("en-US")}</strong>
                {priorYears.length > 0 && (
                  <span className={styles.priorYears}>
                    {" "}({priorYears.map((y) => `${y.year}: ${y.count.toLocaleString("en-US")}`).join(" · ")})
                  </span>
                )}
              </p>
            )}
            {yearsError && (
              <p className={styles.yearsWarning} role="status">
                Yearly discovery totals unavailable ({yearsError.detail})
              </p>
            )}
          </div>

          <table className={styles.methodTable} aria-label="Confirmed exoplanets by discovery method">
            <thead>
              <tr>
                <th scope="col">Discovery method</th>
                <th scope="col" className={styles.barHeader} aria-hidden="true">Share</th>
                <th scope="col" className={styles.countCol}>Confirmed</th>
              </tr>
            </thead>
            <tbody>
              {visibleMethods.map(({ method, count }) => {
                const widthPct = Math.max(1.5, (count / maxMethodCount) * 100);
                return (
                  <tr key={method}>
                    <th scope="row">{method}</th>
                    <td className={styles.barCell} aria-hidden="true">
                      <div className={styles.barTrack}>
                        <div className={styles.barFill} style={{ width: `${widthPct}%` }} />
                      </div>
                    </td>
                    <td className={styles.countCol}>{count.toLocaleString("en-US")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className={styles.explainers}>
            <p>
              <strong>Transit:</strong> measures the tiny, recurring dip in starlight when an orbiting planet crosses in front of its host star.
            </p>
            <p>
              <strong>Radial velocity:</strong> detects periodic shifts in a star&apos;s spectrum caused by the gravitational tug of an unseen planet.
            </p>
          </div>
        </div>

        <SourceStamp source="NASA Exoplanet Archive (Caltech/IPAC)" retrievedAt={result.retrievedAt} />
      </div>
    </PanelFrame>
  );
}
