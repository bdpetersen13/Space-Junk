"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useSkyLocation } from "@/app/panels/sky-location/location-store.client";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import {
  computeGlobalMaxAurora,
  lookupLocalAurora,
  type OvationRouteResponse,
} from "@/lib/sources/sky/aurora";
import styles from "./sky-aurora.module.css";

const REFRESH_MS = 5 * 60_000;
const utcClock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

async function fetchOvation(signal?: AbortSignal): Promise<OvationRouteResponse> {
  try {
    const res = await fetch("/api/sun/ovation", { signal });
    if (!res.ok) {
      return {
        status: "error",
        kind: "http",
        detail: `NOAA SWPC OVATION returned HTTP ${res.status}.`,
        retrievedAt: new Date().toISOString(),
      };
    }
    return (await res.json()) as OvationRouteResponse;
  } catch {
    return {
      status: "error",
      kind: "request",
      detail: "Could not reach NOAA SWPC OVATION.",
      retrievedAt: new Date().toISOString(),
    };
  }
}

export function SkyAuroraClient({ view = "dashboard" }: { view?: PanelView }) {
  const { location } = useSkyLocation();
  const [response, setResponse] = useState<OvationRouteResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const next = await fetchOvation(controller.signal);
      if (!controller.signal.aborted) setResponse(next);
    }
    void load();

    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, REFRESH_MS);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  const forecastStamp =
    response && response.status !== "error"
      ? `NOAA SWPC OVATION · forecast for ${utcClock.format(new Date(response.forecastAt))} UTC`
      : "NOAA SWPC OVATION";

  const frame = {
    id: "sky-aurora",
    title: "Aurora",
    label: forecastStamp,
    expandedHref: "/panels/sky-aurora?from=sky",
  };

  if (response === null) {
    return (
      <PanelFrame {...frame} state="loading" view={view}>
        <p className={styles.loading} role="status">
          Loading aurora forecast…
        </p>
      </PanelFrame>
    );
  }

  if (response.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          headingLevel={view === "expanded" ? 2 : 3}
          title="Aurora forecast unavailable"
          error={{ status: "error", kind: response.kind, detail: response.detail }}
        >
          <form action={async () => setResponse(await fetchOvation())}>
            <RetryButton />
          </form>
        </PanelState>
      </PanelFrame>
    );
  }

  if (response.status === "empty" || response.cells.length === 0) {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <div className={styles.quiet} role="status">
          <Image
            className={styles.quietIcon}
            src="/assets/sun-icons/aurora-quiet.png"
            width={200}
            height={200}
            alt=""
            unoptimized
          />
          <p>Aurora activity is low right now.</p>
        </div>
      </PanelFrame>
    );
  }

  if (!location) {
    const globalPeak = computeGlobalMaxAurora(response.cells);
    return (
      <PanelFrame {...frame} state="ready" view={view}>
        <div className={styles.body}>
          <dl className={styles.facts}>
            <div>
              <dt>Global peak intensity</dt>
              <dd>{globalPeak.display}</dd>
            </div>
          </dl>
          <p className={styles.promptNote}>Set your location for a local estimate.</p>
          <p className={styles.guidance}>
            Auroras are most likely under dark, clear skies toward the geomagnetic poles.
          </p>
        </div>
      </PanelFrame>
    );
  }

  const estimate = lookupLocalAurora(response.cells, location.lat, location.lon);

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <dl className={styles.facts}>
          <div>
            <dt>At your location</dt>
            <dd>{estimate.localDisplay}</dd>
          </div>
          <div>
            <dt>Within 5° {estimate.polewardDirection}</dt>
            <dd>{estimate.polewardDisplay}</dd>
          </div>
        </dl>
        <p className={styles.guidance}>Guidance: {estimate.guidanceSentence}</p>
      </div>
    </PanelFrame>
  );
}
