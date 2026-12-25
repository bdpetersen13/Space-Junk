"use client";

import { Marker, type GeoJSONSource, type Map as MapLibreMap } from "maplibre-gl";
import { Suspense, use, useEffect, useRef, useState } from "react";
import type { CompactRow } from "@/lib/sources/celestrak/compact";
import type { LayerStyle } from "@/components/maps/layers/style-layer";
import { MapBase } from "@/components/maps/map-base.client";
import { issMapGeometry, longitudeNear } from "./geometry";
import type { IssCoordinates, IssPosition } from "./telemetry";
import styles from "./iss.module.css";

const telemetryOverlay: LayerStyle = {
  sources: {
    telemetry: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  },
  layers: [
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
      filter: ["all", ["==", ["geometry-type"], "LineString"], ["!", ["has", "predicted"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#a2b5ba", "line-opacity": 0.62, "line-width": 2, "line-dasharray": [1, 2] },
    },
    {
      id: "iss-predicted-path",
      type: "line",
      source: "telemetry",
      filter: ["==", ["get", "predicted"], true],
      paint: { "line-color": "#68d7de", "line-opacity": 0.85, "line-width": 2, "line-dasharray": [3, 2] },
    },
  ],
};

type MapParts = { map: MapLibreMap; marker: Marker; icon: HTMLImageElement };

function latitudeScale(latitude: number) {
  return Math.cos(Math.min(Math.abs(latitude), 85) * Math.PI / 180);
}

const noPrediction: readonly IssCoordinates[] = [];

function IssPrediction({ source, at, onPrediction }: {
  source: Promise<CompactRow | null>;
  at: number;
  onPrediction: (forecast: { source: Promise<CompactRow | null>; points: readonly IssCoordinates[] }) => void;
}) {
  const elements = use(source);
  useEffect(() => {
    if (!elements) return;
    let current = true;
    void import("@/lib/sources/orbit/station-position").then(({ predictedGroundTrack }) => {
      if (current) onPrediction({ source, points: predictedGroundTrack(elements, at) });
    }).catch(() => undefined);
    return () => { current = false; };
  }, [source, elements, at, onPrediction]);
  return null;
}

export function IssMap({ position, track, stale, prediction }: {
  position: IssPosition;
  track: readonly IssCoordinates[];
  stale: boolean;
  prediction: Promise<CompactRow | null> | null;
}) {
  const parts = useRef<MapParts | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [forecast, setForecast] = useState<{ source: typeof prediction; points: readonly IssCoordinates[] }>();
  const predicted = !stale && forecast?.source === prediction ? forecast.points : noPrediction;


  function attachMarker(map: MapLibreMap) {
    const { longitude, latitude } = position;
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
    };
  }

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

    const geometry = issMapGeometry(stale ? null : position, track, predicted);
    function updateGeometry() {
      void map.getSource<GeoJSONSource>("telemetry")?.setData(geometry);
    }
    if (map.getSource("telemetry")) {
      updateGeometry();
    } else {
      map.on("style.load", updateGeometry);
      return () => { map.off("style.load", updateGeometry); };
    }
  }, [position, stale, track, predicted]);

  return (
    <>
      {prediction && !stale && (
        <Suspense fallback={null}>
          <IssPrediction source={prediction} at={position.observedAt} onPrediction={setForecast} />
        </Suspense>
      )}
      <MapBase
        className={styles.map}
        label="Interactive Earth globe showing ISS position"
        configure={() => ({
          projection: "globe",
          backgroundId: "globe-surface",
          overlay: telemetryOverlay,
          camera: { center: [position.longitude, position.latitude] },
          fitGlobe: {
            minInitialSize: 200,
            zoomForSize: (size) => Math.log2(size * 0.91 * Math.PI * latitudeScale(position.latitude) / 512),
          },
        })}
        onReady={attachMarker}
        onUnavailable={() => setUnavailable(true)}
      />
      {(!stale && position.footprintDiameterKm !== null || track.length > 1 || predicted.length > 1) && (
        <div className={styles.legend} aria-label="ISS map legend">
          {!stale && position.footprintDiameterKm !== null && <p><span className={styles.coverage} aria-hidden="true" />Ground coverage</p>}
          {track.length > 1 && <p><span className={styles.recent} aria-hidden="true" />Recent positions</p>}
          {predicted.length > 1 && <p><span className={styles.predicted} aria-hidden="true" />Predicted</p>}
        </div>
      )}
      {unavailable && <p className={styles.mapUnavailable}>The interactive globe is unavailable on this device.</p>}
    </>
  );
}
