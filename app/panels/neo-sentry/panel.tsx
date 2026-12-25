import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { NearEarthGlyph } from "@/components/near-earth/near-earth-glyph";
import { getSentry } from "@/lib/server/sources/jpl-ssd";
import { buildSentrySummarySentence } from "@/lib/sources/jpl/sentry";
import { retrySentry } from "./actions";
import styles from "./neo-sentry.module.css";
import { SentryTable } from "./sentry-table.client";

const frame = {
  id: "neo-sentry",
  title: "Impact risk watch",
  label: "JPL Sentry",
  expandedHref: "/panels/neo-sentry?from=near-earth",
};

export function NeoSentryLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading} role="status">
        <span className="sr-only">Loading Sentry impact monitoring summary</span>
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function NeoSentryPanel({ now = new Date(), view = "dashboard" }: { now?: Date; view?: PanelView }) {
  const result = await getSentry();

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          headingLevel={view === "expanded" ? 2 : 3}
          title="Impact risk data unavailable"
          error={result}
        >
          <form action={retrySentry}>
            <RetryButton />
          </form>
        </PanelState>
      </PanelFrame>
    );
  }

  if (result.data.count === 0 || result.data.rows.length === 0) {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <p className={styles.empty} role="status">
          No objects are currently listed in the JPL Sentry impact monitoring table.
        </p>
      </PanelFrame>
    );
  }

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <p className={styles.metric}>
          <NearEarthGlyph name="palermo" className={styles.glyph} />
          <span>
            {result.data.count.toLocaleString("en-US")} objects monitored for possible future impacts
          </span>
        </p>
        <p className={styles.explainer}>
          Sentry lists asteroids whose orbits don&apos;t yet rule out an impact in the next 100 years. Most are
          removed as observations improve. The Palermo scale compares an object&apos;s risk with the background
          risk: values below −2 are negligible, between −2 and 0 merit monitoring, and above 0 merit concern.
        </p>
        <p className={styles.highest}>{buildSentrySummarySentence(result.data)}</p>
        <SentryTable rows={result.data.rows} nowMs={now.getTime()} view={view} />
      </div>
    </PanelFrame>
  );
}
