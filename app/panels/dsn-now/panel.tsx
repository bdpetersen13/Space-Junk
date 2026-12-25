import Image from "next/image";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { BandChip } from "@/components/deep-space/deep-space-chip";
import { DeepSpaceGlyph } from "@/components/deep-space/deep-space-glyph";
import { getDsnNow } from "@/lib/server/sources/dsn";
import type { DsnConfigData } from "@/lib/sources/dsn/config";
import type { DsnDish, DsnStation } from "@/lib/sources/dsn/feed";
import {
  classifyDishTargets,
  complexDaylight,
  formatComplexLocalTime,
  formatDishLabel,
  formatSignalSummary,
} from "@/lib/sources/dsn/format";
import { retryDsnNow } from "./actions";
import { DsnUpdatedTime } from "./local-updated.client";
import styles from "./dsn-now.module.css";

const frame = {
  id: "dsn-now",
  title: "Who's Phoning Home",
  expandedHref: "/panels/dsn-now?from=deep-space",
};

const DSN_OFFICIAL_URL = "https://eyes.nasa.gov/apps/dsn-now/dsn.html";

function DishRow({
  dish,
  config,
  expanded,
}: {
  dish: DsnDish;
  config: DsnConfigData | null;
  expanded: boolean;
}) {
  const dishLabel = formatDishLabel(dish.name, config);
  const dishHeader = dishLabel.typeLabel
    ? `${dishLabel.name} · ${dishLabel.typeLabel}`
    : dishLabel.name;
  const classified = classifyDishTargets(dish, config);

  if (classified.kind === "idle") {
    return (
      <li className={styles.dishItem}>
        <div className={styles.staticDish}>
          <span className={styles.dishName}>{dishHeader}</span>
          <span className={styles.idleStatus}>
            <Image
              src="/assets/deep-space-icons/dish-idle.png"
              alt=""
              width={32}
              height={32}
              unoptimized
            />
            <span>Idle</span>
          </span>
        </div>
      </li>
    );
  }

  if (classified.kind === "placeholder") {
    return (
      <li className={styles.dishItem}>
        <div className={styles.staticDish}>
          <span className={styles.dishName}>{dishHeader}</span>
          <span className={styles.placeholderActivity}>
            {classified.activity} <span className={styles.noSpacecraft}>(no spacecraft)</span>
          </span>
        </div>
      </li>
    );
  }

  const pointing =
    dish.azimuthDeg !== null && dish.elevationDeg !== null
      ? `az ${Math.round(dish.azimuthDeg)}° · el ${Math.round(dish.elevationDeg)}°`
      : null;

  return (
    <li className={styles.dishItem}>
      <details className={styles.dishDisclosure} open={expanded ? true : undefined}>
        <summary className={styles.dishSummary}>
          <div className={styles.dishTop}>
            <span className={styles.dishName}>{dishHeader}</span>
            <span className={styles.targetList}>
              {classified.targets.map((target, index) => (
                <span key={target.code}>
                  {index > 0 && <span aria-hidden="true">, </span>}
                  <span className={styles.targetName}>{target.label}</span>
                  {target.unknownCode && (
                    <span className={styles.unknownCode}> (unknown spacecraft code)</span>
                  )}
                </span>
              ))}
            </span>
          </div>
          {dish.signals.length > 0 && (
            <ul className={styles.signals} aria-label={`${dishLabel.name} active signals`}>
              {dish.signals.map((signal, idx) => {
                const formatted = formatSignalSummary(signal);
                return (
                  <li key={`${signal.direction}-${signal.band ?? "none"}-${idx}`} className={styles.signalRow}>
                    <span className={styles.signalDirection}>
                      <DeepSpaceGlyph name={signal.direction === "down" ? "downlink" : "uplink"} />
                      <span>{formatted.directionLabel}</span>
                    </span>
                    {signal.band && <BandChip band={signal.band} />}
                    {formatted.rateLabel && <span className={styles.signalRate}>{formatted.rateLabel}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </summary>
        <dl className={styles.dishMeta}>
          {dish.activity && (
            <div>
              <dt>Activity</dt>
              <dd>{dish.activity}</dd>
            </div>
          )}
          {pointing && (
            <div>
              <dt>Pointing</dt>
              <dd>{pointing}</dd>
            </div>
          )}
          {dish.windSpeedKmH !== null && (
            <div>
              <dt>Wind</dt>
              <dd>{dish.windSpeedKmH} km/h</dd>
            </div>
          )}
        </dl>
      </details>
    </li>
  );
}

function ComplexCard({
  station,
  config,
  expanded,
}: {
  station: DsnStation;
  config: DsnConfigData | null;
  expanded: boolean;
}) {
  const localClock = formatComplexLocalTime(station.timeUtcMs, station.timeZoneOffsetMs);
  const daylight = complexDaylight(station.name, station.timeUtcMs, config);
  const Heading = expanded ? "h2" : "h3";

  return (
    <section className={styles.complexCard} aria-label={`${station.friendlyName} complex`}>
      <header className={styles.complexHeader}>
        <div>
          <Heading className={styles.complexTitle}>{station.friendlyName}</Heading>
          {daylight.region && <p className={styles.complexRegion}>{daylight.region}</p>}
        </div>
        <p className={styles.complexClock}>
          <span>{localClock}</span>
          <span aria-hidden="true"> · </span>
          <span className={styles.daylightBadge}>
            <DeepSpaceGlyph name={daylight.state === "Day" ? "day" : "night"} />
            <span>{daylight.state}</span>
          </span>
        </p>
      </header>
      {station.dishes.length > 0 ? (
        <ul className={styles.dishList}>
          {station.dishes.map((dish) => (
            <DishRow key={dish.name} dish={dish} config={config} expanded={expanded} />
          ))}
        </ul>
      ) : (
        <p className={styles.noDishes}>No active antennas reported at this complex.</p>
      )}
    </section>
  );
}

export function DsnNowLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading Deep Space Network status…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function DsnNowPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const result = await getDsnNow();
  const headingLevel = view === "expanded" ? 2 : 3;

  if (result.status === "error") {
    const httpMatch = result.detail.match(/HTTP \d+/);
    const formattedError = result.kind === "http" && httpMatch
      ? { ...result, detail: `DSN Now feed unavailable (${httpMatch[0]}).` }
      : result;

    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          title="DSN Now feed unavailable"
          headingLevel={headingLevel}
          error={formattedError}
        >
          <div className={styles.errorActions}>
            <form action={retryDsnNow}>
              <RetryButton nextAttemptAt={result.nextAttemptAt ?? result.retryAt} />
            </form>
            <a className={styles.externalLink} href={DSN_OFFICIAL_URL}>
              Open NASA DSN Now <span aria-hidden="true">↗</span>
            </a>
          </div>
        </PanelState>
      </PanelFrame>
    );
  }

  if (result.status === "empty") {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <PanelState
          state="empty"
          title="No spacecraft being tracked at this moment"
          detail="NASA Deep Space Network reported no active spacecraft targets across Goldstone, Madrid, and Canberra."
          headingLevel={headingLevel}
          icon={<Image src="/assets/deep-space-icons/dish-idle.png" alt="" width={64} height={64} unoptimized />}
        />
      </PanelFrame>
    );
  }

  const { feed, config, configUnavailable, activeSpacecraft } = result.data;
  const feedTimeMs = feed.timestampMs ?? feed.stations[0]?.timeUtcMs ?? result.retrievedAt;
  const expanded = view === "expanded";

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <div className={styles.statusBar}>
          <p className={styles.statusHeadline}>
            <DeepSpaceGlyph name="spacecraft" />
            <span>
              Tracking {activeSpacecraft} spacecraft right now · NASA Deep Space Network · Updated{" "}
              <DsnUpdatedTime timeUtcMs={feedTimeMs} />
            </span>
          </p>
          {configUnavailable && (
            <p className={styles.configWarning} role="status">
              Spacecraft names unavailable
            </p>
          )}
        </div>

        <div className={styles.complexGrid}>
          {feed.stations.map((station) => (
            <ComplexCard key={station.name} station={station} config={config} expanded={expanded} />
          ))}
        </div>

        <div className={styles.footerRow}>
          <p className={styles.explainer}>
            Three complexes about 120° apart in longitude keep every deep-space mission in view as Earth turns.
          </p>
          <SourceStamp
            source="NASA Deep Space Network"
            observedAt={feedTimeMs}
            retrievedAt={result.retrievedAt}
          />
        </div>
      </div>
    </PanelFrame>
  );
}
