"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useSkyLocation } from "@/app/panels/sky-location/location-store.client";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { LocationPrompt } from "@/components/sky/location-prompt.client";
import { MoonPhaseGlyph, SkyGlyph } from "@/components/sky/sky-glyph";
import { formatLocalClock, getBrowserZoneAbbreviation } from "@/components/sky/time-format";
import { isFarFromBrowserTimezone } from "@/lib/sources/sky/location";
import { computeTonight, type TonightSummary } from "@/lib/sources/sky/tonight";
import styles from "./sky-tonight.module.css";

function TimeSpan({ ms }: { ms: number | null }) {
  if (ms === null) return <span>—</span>;
  const { local, utcTooltip } = formatLocalClock(ms);
  return (
    <time dateTime={new Date(ms).toISOString()} title={utcTooltip} className={styles.timeStamp}>
      {local}
    </time>
  );
}

export function SkyTonightClient({ view = "dashboard" }: { view?: PanelView }) {
  const { location } = useSkyLocation();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const computed = useMemo<{ ok: true; data: TonightSummary } | { ok: false } | null>(() => {
    if (!location) return null;
    try {
      return { ok: true, data: computeTonight(location.lat, location.lon, new Date(nowMs)) };
    } catch {
      return { ok: false };
    }
  }, [location, nowMs]);

  const frame = {
    id: "sky-tonight",
    title: "Tonight",
    label: location ? `Computed in browser · ${getBrowserZoneAbbreviation()}` : "Computed for your location",
    expandedHref: "/panels/sky-tonight?from=sky",
  };

  if (!location || computed === null) {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <LocationPrompt message="Set your location to see tonight's sky." />
      </PanelFrame>
    );
  }

  if (!computed.ok) {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          headingLevel={view === "expanded" ? 2 : 3}
          title="Couldn't compute tonight's sky."
          error={{ status: "error", kind: "parse", detail: "Couldn't compute tonight's sky." }}
        >
          <form action={() => setNowMs(Date.now())}>
            <RetryButton />
          </form>
        </PanelState>
      </PanelFrame>
    );
  }

  const s = computed.data;
  const farZone = isFarFromBrowserTimezone(location.lon, -new Date(nowMs).getTimezoneOffset());

  const moonTiming =
    s.moonsetMs !== null && s.moonriseMs !== null
      ? s.moonsetMs < s.moonriseMs
        ? <> · sets <TimeSpan ms={s.moonsetMs} /></>
        : <> · rises <TimeSpan ms={s.moonriseMs} /></>
      : s.moonsetMs !== null
        ? <> · sets <TimeSpan ms={s.moonsetMs} /></>
        : s.moonriseMs !== null
          ? <> · rises <TimeSpan ms={s.moonriseMs} /></>
          : null;

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        {s.isDaytimeNow && (
          <div className={styles.dayBanner}>
            <Image
              className={styles.dayIcon}
              src="/assets/sky-icons/daylight.png"
              width={200}
              height={200}
              alt=""
              unoptimized
            />
            <span>It&apos;s daytime: passes and planets are visible after dusk.</span>
          </div>
        )}

        {farZone && (
          <p className={styles.zoneNote}>Times shown in your device&apos;s time zone.</p>
        )}

        <dl className={styles.facts}>
          <div>
            <dt>
              <SkyGlyph name="twilight" />
              <span>Sun</span>
            </dt>
            <dd>
              {s.sunState === "polar-night" ? (
                <span>The Sun doesn&apos;t rise today</span>
              ) : s.sunState === "polar-day" ? (
                <span>The Sun doesn&apos;t set today</span>
              ) : (
                <span>
                  Sets <TimeSpan ms={s.sunsetMs} /> · Rises <TimeSpan ms={s.sunriseMs} />
                </span>
              )}
            </dd>
          </div>

          <div>
            <dt>Dark sky</dt>
            <dd>
              {s.astronomicalDuskMs !== null && s.astronomicalDawnMs !== null ? (
                <span>
                  <TimeSpan ms={s.astronomicalDuskMs} /> → <TimeSpan ms={s.astronomicalDawnMs} />
                </span>
              ) : s.sunState === "polar-night" ? (
                <span>Dark throughout the day</span>
              ) : (
                <span>No full astronomical darkness tonight</span>
              )}
            </dd>
          </div>

          <div>
            <dt>Moon</dt>
            <dd className={styles.moonValue}>
              <MoonPhaseGlyph phaseAngleDeg={s.moon.angleDeg} />
              <span>
                {s.moon.name} · ~{s.moon.illuminatedPercent}% lit
                {moonTiming}
              </span>
            </dd>
          </div>
        </dl>

        <div className={styles.twilightGrid} aria-label="Twilight times">
          <div className={styles.twilightCell}>
            <span className={styles.twilightLabel}>Civil (−6°)</span>
            <span>
              <TimeSpan ms={s.civilDuskMs} /> / <TimeSpan ms={s.civilDawnMs} />
            </span>
          </div>
          <div className={styles.twilightCell}>
            <span className={styles.twilightLabel}>Nautical (−12°)</span>
            <span>
              <TimeSpan ms={s.nauticalDuskMs} /> / <TimeSpan ms={s.nauticalDawnMs} />
            </span>
          </div>
          <div className={styles.twilightCell}>
            <span className={styles.twilightLabel}>Astronomical (−18°)</span>
            <span>
              <TimeSpan ms={s.astronomicalDuskMs} /> / <TimeSpan ms={s.astronomicalDawnMs} />
            </span>
          </div>
        </div>

        <h3 className={styles.subHeading}>
          <span>Planets (1 h after civil dusk)</span>
        </h3>
        {s.planets.length === 0 ? (
          <p className={styles.muted}>
            No naked-eye planets above 10° altitude one hour after civil dusk.
          </p>
        ) : (
          <ul className={styles.planetList}>
            {s.planets.map((planet) => (
              <li key={planet.name} className={styles.planetRow}>
                <span className={styles.planetName}>
                  <SkyGlyph name="planet" />
                  <span>{planet.name}</span>
                </span>
                <span
                  className={styles.planetMeta}
                  title={`${planet.compass.word} (azimuth ${Math.round(planet.azimuthDeg)}°), magnitude ${planet.magnitude.toFixed(1)}`}
                >
                  {planet.compass.abbr} · {Math.round(planet.altitudeDeg)}° high · {planet.brightness}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PanelFrame>
  );
}
