import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { getApophis, getCloseApproaches } from "@/lib/server/sources/jpl-ssd";
import { retryRuler } from "./actions";
import { DistanceRuler, type RulerPoint } from "./distance-ruler.client";
import styles from "./neo-ruler.module.css";

const frame = {
  id: "neo-ruler",
  title: "How close is close?",
  label: "Logarithmic scale · 100 km to 10 LD",
  expandedHref: "/panels/neo-ruler?from=near-earth",
};

export function NeoRulerLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading} role="status">
        <span className="sr-only">Loading near-Earth distance ruler</span>
      </div>
    </PanelFrame>
  );
}

export async function NeoRulerPanel({ view = "dashboard" }: { view?: PanelView }) {
  const [cadResult, apophisResult] = await Promise.all([getCloseApproaches(), getApophis()]);
  const apophisKm = apophisResult.status === "ready" ? apophisResult.data.distKm : null;

  const points: RulerPoint[] =
    cadResult.status === "ready"
      ? cadResult.data.approaches.map((row) => ({
          des: row.des,
          fullname: row.fullname,
          distKm: row.distKm,
          distLd: row.distLd,
          approxUtcMinuteMs: row.approxUtcMinuteMs,
        }))
      : [];

  return (
    <PanelFrame {...frame} state={cadResult.status} view={view}>
      <div className={styles.body}>
        <DistanceRuler approaches={points} apophisKm={apophisKm} />

        {cadResult.status === "empty" && (
          <p className={styles.emptyNote} role="status">
            No approaches within 10 LD in the next 60 days.
          </p>
        )}

        {cadResult.status === "error" && (
          <div className={styles.inlineError} role="alert" data-error-kind={cadResult.kind}>
            <p>Close-approach markers unavailable: {cadResult.detail}</p>
            <form action={retryRuler}>
              <RetryButton />
            </form>
          </div>
        )}

        <div className={styles.footerRow}>
          <p className={styles.caption}>
            Distances measured from Earth&apos;s center. 1 lunar distance (LD) = 384,400 km.
          </p>
        </div>
      </div>
    </PanelFrame>
  );
}
