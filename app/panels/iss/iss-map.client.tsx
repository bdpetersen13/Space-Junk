"use client";

import { AttributionControl, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from "maplibre-gl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { earthImageryLayer, earthImagerySource } from "@/components/maps/earth-imagery";
import { issMapGeometry, longitudeNear } from "./geometry";
import type { IssCoordinates, IssPosition } from "./telemetry";
import styles from "./iss.module.css";

const mapStyle: StyleSpecification = {
  version: 8,
  projection: { type: "globe" },
  sky: {
    "atmosphere-blend": 0.32,
    "horizon-color": "#36545d",
    "sky-color": "#071116",
    "sky-horizon-blend": 0.12,
  },
  sources: {
    "earth-imagery": earthImagerySource,
    telemetry: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  },
  layers: [
    { id: "globe-surface", type: "background", paint: { "background-color": "#102025" } },
    earthImageryLayer,
    {
      id: "iss-footprint",
      type: "fill",
      source: "telemetry",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": "#68d7de", "fill-opacity": 0.22 },
    },
    {
      id: "iss-footprint-edge",
      type: "line",
      source: "telemetry",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "line-color": "#68d7de", "line-opacity": 0.72, "line-width": 1 },
    },
    {
      id: "iss-trailing-path",
      type: "line",
      source: "telemetry",
      filter: ["==", ["geometry-type"], "LineString"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#a2b5ba", "line-opacity": 0.62, "line-width": 2, "line-dasharray": [1, 2] },
    },
  ],
};

type MapParts = { map: MapLibreMap; marker: Marker; icon: HTMLImageElement };

function latitudeScale(latitude: number) {
  return Math.cos(Math.min(Math.abs(latitude), 85) * Math.PI / 180);
}

export function IssMap({ position, track, stale }: {
  position: IssPosition;
  track: readonly IssCoordinates[];
  stale: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const parts = useRef<MapParts | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const initialPosition = useEffectEvent(() => position);

  useEffect(() => {
    const host = container.current;
    if (!host) return;

    const { longitude, latitude } = initialPosition();
    let size = Math.max(200, Math.min(host.clientHeight, host.clientWidth));
    // Turbopack serves the worker as a separate, hashed asset.
    setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: host,
        style: mapStyle,
        center: [longitude, latitude],
        zoom: Math.log2(size * 0.91 * Math.PI * latitudeScale(latitude) / 512),
        minZoom: -2,
        maxZoom: 8,
        maxPitch: 0,
        dragRotate: false,
        scrollZoom: false,
        attributionControl: false,
      });
    } catch {
      const frame = requestAnimationFrame(() => setUnavailable(true));
      return () => cancelAnimationFrame(frame);
    }

    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new AttributionControl({ compact: false }), "bottom-right");
    map.getCanvas().setAttribute("aria-label", "Interactive Earth globe showing ISS position");
    map.on("resize", () => {
      const nextSize = Math.min(host.clientHeight, host.clientWidth);
      if (nextSize <= 0 || nextSize === size) return;
      const zoom = map.getZoom() + Math.log2(nextSize / size);
      size = nextSize;
      map.jumpTo({ zoom });
    });

    const element = document.createElement("span");
    element.className = styles.marker;
    element.setAttribute("role", "img");
    const icon = document.createElement("img");
    icon.alt = "";
    element.appendChild(icon);
    const marker = new Marker({
      element,
      pitchAlignment: "viewport",
      rotationAlignment: "viewport",
      opacityWhenCovered: 0,
    }).setLngLat([longitude, latitude]).addTo(map);
    parts.current = { map, marker, icon };

    return () => {
      parts.current = null;
      marker.remove();
      map.remove();
    };
  }, []);

  useEffect(() => {
    if (!parts.current) return;
    const { map, marker, icon } = parts.current;
    const { longitude, latitude, visibility } = position;
    const center = map.getCenter();
    const previous = marker.getLngLat();
    if (Math.abs(center.lat - previous.lat) < 0.01 &&
        Math.abs(center.lng - longitudeNear(previous.lng, center.lng)) < 0.01 &&
        (previous.lat !== latitude || previous.lng !== longitude)) {
      const zoom = map.getZoom() + Math.log2(latitudeScale(latitude) / latitudeScale(center.lat));
      map.jumpTo({ center: [longitudeNear(longitude, center.lng), latitude], zoom });
    }

    const element = marker.getElement();
    element.dataset.visibility = stale ? "stale" : visibility;
    element.setAttribute("aria-label", stale ? "Last known ISS position" : "Current ISS position");
    icon.src = stale ? "/assets/iss-icons/iss-marker-signal-loss@2x.png" : "/assets/iss-icons/iss-marker@2x.png";
    marker.setLngLat([longitude, latitude]).setOpacity(stale ? 0.35 : 1, 0);

    const geometry = issMapGeometry(stale ? null : position, track);
    function updateGeometry() {
      void map.getSource<GeoJSONSource>("telemetry")?.setData(geometry);
    }
    if (map.getSource("telemetry")) {
      updateGeometry();
    } else {
      map.on("style.load", updateGeometry);
      return () => { map.off("style.load", updateGeometry); };
    }
  }, [position, stale, track]);

  return (
    <>
      <div className={styles.map} ref={container} />
      {unavailable && <p className={styles.mapUnavailable}>The interactive globe is unavailable on this device.</p>}
    </>
  );
}
