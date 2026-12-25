"use client";

import { useState } from "react";
import { EarthGlyph } from "@/components/earth/earth-glyph";
import { LayerToggle } from "@/components/console/layer-toggle.client";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { retryEarthLayer } from "./actions";
import type { EarthNowData } from "./data";
import { layerIds, type EarthLayer } from "./layers";
import styles from "./earth-now.module.css";

export const layersCopy: Record<EarthLayer, { name: string; source: string; fallback?: string; empty?: string }> = {
  truecolor: { name: "True color (today)", source: "NASA GIBS · NOAA-20 VIIRS" },
  night: { name: "Night lights", source: "NASA GIBS · VIIRS Black Marble", fallback: "Composite (2016)" },
  terminator: { name: "Day/night line", source: "Computed", fallback: "Updated every minute" },
  eonet: { name: "Natural events", source: "NASA EONET", empty: "No open natural events." },
  quakes: { name: "Earthquakes (24 h, M4.5+)", source: "USGS", empty: "No M4.5+ earthquakes in the past 24 hours." },
  gdacs: { name: "Disaster alerts", source: "GDACS", empty: "No current Orange or Red alerts." },
  cyclones: { name: "Tropical cyclones", source: "NOAA NHC + GDACS", empty: "No active tropical cyclones in the feeds." },
  aurora: { name: "Aurora forecast", source: "NOAA SWPC OVATION", empty: "Aurora activity is low." },
  imerg: { name: "Precipitation (30 min)", source: "NASA GIBS · IMERG", empty: "No imagery time available." },
  labels: { name: "Place labels", source: "NASA GIBS · Reference labels" },
};

export function LayersPanel({ state, selection, onToggle }: {
  state: EarthNowData["state"];
  selection: readonly EarthLayer[];
  onToggle(id: EarthLayer, checked: boolean): void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={styles.layers}>
      <button className={styles.layersButton} type="button" aria-expanded={open} aria-controls="earth-now-layers"
        onClick={() => setOpen(!open)}>
        <EarthGlyph name="layers" />
        Layers
        <span className={styles.chevron} aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <ul id="earth-now-layers" className={styles.layerList} hidden={!open}>
        {layerIds.map((id) => {
          const { name, source, fallback, empty } = layersCopy[id];
          const layer = state[id];
          return (
            <LayerToggle key={id} name={name} source={source} checked={selection.includes(id)}
              onChange={(checked) => onToggle(id, checked)}
              freshness={layer.freshness ? <time dateTime={layer.freshness.value}>{layer.freshness.label}</time> : fallback}
              feedback={
                <>
                  {layer.empty && <p className={styles.layerEmpty}>{empty}</p>}
                  {layer.issues?.map(({ source, error, nextAttemptAt }) => (
                    <form action={retryEarthLayer} className={styles.layerIssue} data-error-kind={error.kind} key={source}>
                      <p>{error.detail}</p>
                      <input type="hidden" name="source" value={source} />
                      <RetryButton nextAttemptAt={nextAttemptAt} />
                    </form>
                  ))}
                </>
              }
            />
          );
        })}
      </ul>
    </div>
  );
}

export function EarthLegend({ selection }: { selection: readonly EarthLayer[] }) {
  const quakes = selection.includes("quakes");
  const disasters = selection.includes("gdacs");
  const aurora = selection.includes("aurora");
  const terminator = selection.includes("terminator");
  if (!quakes && !disasters && !aurora && !terminator) return null;
  return (
    <div className={styles.legend} aria-label="Map legend">
      {quakes && <div className={styles.legendGroup}>
        <span>Magnitude</span>
        {["M4.5", "M6", "M7+"].map((name, index) => (
          <span key={name} className={styles.quakeLegend}><i data-size={index} aria-hidden="true" />{name}</span>
        ))}
      </div>}
      {disasters && <div className={styles.legendGroup}>
        <span>GDACS alert levels</span><span className={styles.orange}>Orange</span><span className={styles.red}>Red</span>
      </div>}
      {aurora && <div className={styles.legendGroup}>
        <span>Forecast aurora intensity</span><span>Low</span><i className={styles.auroraScale} aria-hidden="true" /><span>High</span>
      </div>}
      {terminator && <div className={styles.legendGroup}>
        <EarthGlyph name="terminator" /><span>Day/night line</span>
      </div>}
    </div>
  );
}
