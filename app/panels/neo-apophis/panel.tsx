import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { getApophis, getSbdb } from "@/lib/server/sources/jpl-ssd";
import { roundToThreeSigFigs } from "@/lib/sources/jpl/format";
import { retryApophis } from "./actions";
import { ApophisCountdown, ApophisInspectButton } from "./apophis-countdown.client";
import styles from "./neo-apophis.module.css";

const frame = {
  id: "neo-apophis",
  title: "Apophis · 13 April 2029",
  label: "JPL CAD",
  expandedHref: "/panels/neo-apophis?from=near-earth",
};

const GEO_ALTITUDE_FROM_CENTER_KM = 42_164;
const utcTimeOnly = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export function NeoApophisLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading} role="status">
        <span className="sr-only">Loading Apophis 2029 flyby data</span>
        <span aria-hidden="true" />
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function NeoApophisPanel({ now = new Date(), view = "dashboard" }: { now?: Date; view?: PanelView }) {
  const [apophis, sbdb] = await Promise.all([getApophis(), getSbdb("99942")]);

  if (apophis.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <div className={styles.body}>
          <ApophisCountdown
            targetUtcMs={null}
            initialNowMs={now.getTime()}
            scheduleLabel="99942 Apophis closest approach on 13 April 2029"
          />
          <PanelState
            state="error"
            headingLevel={view === "expanded" ? 2 : 3}
            title="Apophis flyby data unavailable"
            error={apophis}
          >
            <form action={retryApophis}>
              <RetryButton />
            </form>
          </PanelState>
        </div>
      </PanelFrame>
    );
  }

  const row = apophis.data;
  const tdbClock = row.cdTdb.split(/\s+/)[1] ?? row.cdTdb;
  const approxUtcClock = utcTimeOnly.format(row.approxUtcMinuteMs);
  const roundedKm = Math.round(roundToThreeSigFigs(row.distKm));
  const insideGeo = row.distKm < GEO_ALTITUDE_FROM_CENTER_KM;
  const distanceLine = `≈ ${roundedKm.toLocaleString("en-US")} km from Earth's center (${(row.distLd).toFixed(2)} lunar distances (LD))${insideGeo ? ": inside the geostationary belt" : ""}`;

  const sbdbDiameterKm =
    sbdb.status === "ready" && sbdb.data.found ? sbdb.data.record.diameterKm : null;
  const sizeLine = sbdbDiameterKm
    ? `≈ ${Math.round(sbdbDiameterKm.value * 1_000).toLocaleString("en-US")} m (SBDB) · H ${row.h}`
    : `H ${row.h}`;

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <ApophisCountdown
          targetUtcMs={row.approxUtcMs}
          initialNowMs={now.getTime()}
          scheduleLabel={`99942 Apophis closest approach scheduled for 13 April 2029 at ${tdbClock} TDB (approximately ${approxUtcClock} UTC)`}
        />
        <dl className={styles.facts}>
          <div>
            <dt>Closest approach</dt>
            <dd title="JPL reports TDB, about 69 seconds ahead of UTC.">
              {tdbClock} TDB (≈ {approxUtcClock} UTC)
            </dd>
          </div>
          <div>
            <dt>Distance</dt>
            <dd>{distanceLine}</dd>
          </div>
          <div>
            <dt>Speed</dt>
            <dd>{row.vRelKmS.toFixed(2)} km/s relative to Earth</dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd>{sizeLine}</dd>
          </div>
        </dl>
        <p className={styles.context}>
          Visible to the naked eye from parts of Earth. No impact risk in 2029 ({" "}
          <a
            href="https://science.nasa.gov/solar-system/asteroids/apophis/"
            target="_blank"
            rel="noreferrer"
          >
            NASA Apophis overview ↗
          </a>
          ).
        </p>
        <div className={styles.actions}>
          <ApophisInspectButton />
        </div>
      </div>
    </PanelFrame>
  );
}
