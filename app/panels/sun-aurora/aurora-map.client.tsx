"use client";

import type { FeatureCollection, Point } from "geojson";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useMemo, useRef, useState } from "react";
import { MapBase } from "@/components/maps/map-base.client";
import { styleLayer } from "@/components/maps/layers/style-layer";
import { solarTerminator } from "@/lib/sources/solar/terminator";
import type { OvationGrid } from "@/lib/sources/swpc/ovation";
import { HemisphereControl, type Hemisphere } from "./hemisphere";
import styles from "./aurora.module.css";

function auroraLayer(cells: OvationGrid["cells"]) {
  const data: FeatureCollection<Point, { intensity: number }> = {
    type: "FeatureCollection",
    features: cells.map(([longitude, latitude, intensity]) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [longitude, latitude] },
      properties: { intensity },
    })),
  };
  return styleLayer("aurora-intensity", {
    sources: { "aurora-cells": { type: "geojson", data } },
    layers: [{
      id: "aurora-intensity",
      type: "circle",
      source: "aurora-cells",
      layout: { "circle-sort-key": ["get", "intensity"] },
      paint: {
        "circle-color": ["interpolate", ["exponential", 0.9], ["get", "intensity"], 3, "#1f5e4a", 100, "#8fe3b6"],
        "circle-opacity": ["interpolate", ["exponential", 0.9], ["get", "intensity"], 3, 0.25, 100, 0.9],
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 1.3, 4, 4, 8, 8],
        "circle-blur": 0.6,
        "circle-pitch-alignment": "map",
      },
    }],
  });
}

function terminatorLayer({ nightside, dark }: ReturnType<typeof solarTerminator>) {
  return styleLayer("aurora-terminator", {
    sources: {
      "civil-twilight": { type: "geojson", data: nightside },
      "night-shade": { type: "geojson", data: dark },
    },
    layers: [
      { id: "civil-twilight", type: "fill", source: "civil-twilight",
        paint: { "fill-color": "#050c10", "fill-opacity": 0.24 } },
      { id: "night-shade", type: "fill", source: "night-shade",
        paint: { "fill-color": "#050c10", "fill-opacity": 0.42 } },
    ],
  });
}

function polarCenter(hemisphere: Hemisphere, longitude: number): [number, number] {
  return [longitude, hemisphere === "North" ? 68 : -68];
}

export function AuroraMap({ grid }: { grid: OvationGrid }) {
  const map = useRef<MapLibreMap>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [hemisphere, setHemisphere] = useState<Hemisphere>("North");
  const { forecastAt, cells } = grid;
  const terminator = useMemo(() => solarTerminator(new Date(forecastAt)), [forecastAt]);
  const layers = useMemo(() => [terminatorLayer(terminator), auroraLayer(cells)], [terminator, cells]);
  const longitude = terminator.subsolar[0];

  function showHemisphere(value: Hemisphere) {
    setHemisphere(value);
    map.current?.jumpTo({ center: polarCenter(value, longitude) });
  }

  return (
    <>
      <div className={styles.viewport} data-map-status={status} data-hemisphere={hemisphere.toLowerCase()}>
        <MapBase
          className={styles.map}
          label="Interactive Earth globe with aurora forecasts and day and night shading"
          configure={() => ({
            projection: "globe",
            backgroundId: "aurora-ocean",
            camera: { center: polarCenter(hemisphere, longitude), renderWorldCopies: false },
            fitGlobe: {
              minInitialSize: 1,
              zoomForSize: (size) => Math.log2(size * 0.56 * Math.PI / 512),
            },
          })}
          onReady={(instance) => {
            map.current = instance;
            instance.once("load", () => setStatus("ready"));
            return () => { map.current = null; };
          }}
          onUnavailable={() => setStatus("unavailable")}
          layers={layers}
        />
        {status !== "ready" && (
          <p className={styles.mapMessage} role="status">
            {status === "loading" ? "Loading aurora globe…" : "Globe unavailable on this device."}
          </p>
        )}
      </div>
      <div className={styles.controls}>
        <HemisphereControl value={hemisphere} onSelect={showHemisphere} />
        <div className={styles.legend}>
          <p>Forecast aurora intensity</p>
          <div className={styles.legendScale}><span>Low</span><i aria-hidden="true" /><span>High</span></div>
        </div>
      </div>
    </>
  );
}
