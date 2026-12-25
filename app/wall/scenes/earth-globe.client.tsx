"use client";

import { Marker, type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { EarthNowData } from "@/app/panels/earth-now/data";
import { defaultLayers } from "@/app/panels/earth-now/layers";
import { MapBase } from "@/components/maps/map-base.client";
import { makeEarthStyle, showEarthLayers, updateEarthData, updateEarthMinute } from "@/components/maps/layers/earth-overlays";
import { enableNightLightsProtocol } from "@/components/maps/layers/night-lights";
import { subsolarPoint } from "@/lib/sources/solar/terminator";
import { useSceneVisit } from "../scene-visit.client";
import styles from "../wall.module.css";

const minuteMs = 60_000;
// Three turns of 120° show the whole planet during a 60-second scene without
// redrawing the map continuously.
const turnMs = 20_000;

export function WallEarthGlobe({ data, now }: { data: EarthNowData; now: number }) {
  const visit = useSceneVisit();
  const [started, setStarted] = useState(visit !== null);
  if (visit !== null && !started) setStarted(true);
  return (
    <div className={styles.globeStage}>
      {started && <EarthMap data={data} now={now} visit={visit} />}
    </div>
  );
}

function EarthMap({ data, now, visit }: { data: EarthNowData; now: number; visit: number | null }) {
  const active = visit !== null;
  const map = useRef<MapLibreMap>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [minute, setMinute] = useState(Math.floor(now / minuteMs));
  const [mapLayers] = useState(() => makeEarthStyle(data, minute));

  useEffect(() => {
    if (!active) return;
    const update = () => setMinute(Math.floor(Date.now() / minuteMs));
    const task = window.setTimeout(update, 0);
    const timer = window.setInterval(update, minuteMs);
    return () => {
      window.clearTimeout(task);
      window.clearInterval(timer);
    };
  }, [active]);

  useEffect(() => {
    const globe = map.current;
    if (status !== "ready" || !globe) return;
    updateEarthData(globe, data);
    showEarthLayers(globe, defaultLayers, false);
    const markers = data.features.filter(({ layer }) => layer === "eonet").map((feature) => {
      const element = document.createElement("span");
      element.className = styles.eventMarker;
      if (feature.icon) {
        const icon = document.createElement("img");
        icon.src = feature.icon;
        icon.alt = "";
        element.append(icon);
      }
      return new Marker({ element, opacityWhenCovered: "0" })
        .setLngLat([feature.longitude, feature.latitude]).addTo(globe);
    });
    return () => { for (const marker of markers) marker.remove(); };
  }, [status, data]);

  useEffect(() => {
    if (status === "ready" && map.current) updateEarthMinute(map.current, data, minute);
  }, [status, data, minute]);

  useEffect(() => {
    if (status !== "ready" || !active) return;
    const timer = window.setInterval(() => {
      const globe = map.current;
      if (!globe || document.hidden) return;
      const { lng, lat } = globe.getCenter();
      // MapLibre turns this into an instant cut under reduced motion.
      globe.easeTo({ center: [lng + 120, lat], duration: 3_000 });
    }, turnMs);
    return () => window.clearInterval(timer);
  }, [status, active]);

  return (
    <>
      <div className={styles.globeViewport} data-wall-globe="earth" data-globe-state={status}>
        <MapBase className={styles.globeMap}
          label="Earth globe with current imagery, natural events, and earthquakes"
          configure={() => {
            enableNightLightsProtocol(data.base);
            const [longitude] = subsolarPoint(new Date(minute * minuteMs));
            return {
              projection: "globe", backgroundId: "earth-ocean", showDefaultImagery: false,
              camera: { center: [longitude - 62, 17], renderWorldCopies: false },
              fitGlobe: { minInitialSize: 1, zoomForSize: (size) => Math.log2(size * 0.86 * Math.PI / 512) },
            };
          }}
          onReady={(instance) => {
            map.current = instance;
            instance.once("load", () => setStatus("ready"));
            return () => { map.current = null; };
          }}
          onUnavailable={() => setStatus("unavailable")}
          layers={mapLayers}
        />
        {status !== "ready" && (
          <p className={styles.globeMessage}>
            {status === "loading" ? "Loading Earth globe…" : "Globe unavailable on this device."}
          </p>
        )}
      </div>
      {status === "ready" && (
        <div className={styles.globeCaption}>
          <p>
            Icons: natural events · Dots: M4.5+ earthquakes, past 24 h ·{" "}
            {data.trueColor ? `Imagery ${data.trueColor.slice(0, 10)}` : "Today's imagery unavailable: showing Blue Marble"}
          </p>
        </div>
      )}
    </>
  );
}
