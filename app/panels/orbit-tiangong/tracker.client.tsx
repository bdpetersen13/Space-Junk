"use client";

import { Marker, type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { formatIssCoordinate } from "@/app/panels/iss/telemetry";
import { MapBase } from "@/components/maps/map-base.client";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { consoles } from "@/lib/consoles";
import type { CompactRow } from "@/lib/sources/celestrak/compact";
import { stationPosition, type StationPosition } from "@/lib/sources/orbit/station-position";
import styles from "@/app/panels/iss/iss.module.css";

const epochFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const speed = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function TiangongTracker({ elements, initialPosition }: { elements: CompactRow; initialPosition: StationPosition }) {
  const [sample, setSample] = useState({ elements, position: initialPosition });
  const [unavailable, setUnavailable] = useState(false);
  const marker = useRef<Marker | null>(null);
  const position = sample.elements === elements ? sample.position : initialPosition;
  const { latitude, longitude, altitudeKm, speedKph } = position;
  const crew = consoles.find(({ slug }) => slug === "launches-crew");
  const epoch = elements[4];

  useEffect(() => {
    function update() {
      if (document.hidden) return;
      const next = stationPosition(elements, new Date());
      if (next) setSample({ elements, position: next });
    }
    const ticker = window.setInterval(update, 15_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(ticker);
      document.removeEventListener("visibilitychange", update);
    };
  }, [elements]);

  useEffect(() => { marker.current?.setLngLat([longitude, latitude]); }, [longitude, latitude]);

  function attachMarker(map: MapLibreMap) {
    const element = document.createElement("span");
    element.className = styles.marker;
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", "Tiangong position (computed)");
    const icon = document.createElement("img");
    icon.src = "/assets/orbit-icons/tiangong-marker@2x.png";
    icon.alt = "";
    element.appendChild(icon);
    const instance = new Marker({ element, opacityWhenCovered: 0 }).setLngLat([longitude, latitude]).addTo(map);
    marker.current = instance;
    return () => {
      marker.current = null;
      instance.remove();
    };
  }

  return (
    <div className={styles.tracker}>
      <div className={styles.viewport}>
        <MapBase className={styles.map} label="Interactive Earth globe showing Tiangong’s computed position"
          configure={() => ({
            projection: "globe", backgroundId: "tiangong-surface", camera: { center: [longitude, latitude] },
            fitGlobe: { minInitialSize: 200, zoomForSize: (size) =>
              Math.log2(size * 0.85 * Math.PI * Math.cos(latitude * Math.PI / 180) / 512) },
          })}
          onReady={attachMarker} onUnavailable={() => setUnavailable(true)} />
        {unavailable && <p className={styles.mapUnavailable}>The interactive globe is unavailable on this device.</p>}
      </div>
      <div className={styles.telemetry}>
        <p className={styles.live}>Computed · CelesTrak GP</p>
        <dl className={styles.readout} aria-label="Computed Tiangong telemetry">
          <div><dt>Latitude</dt><dd>{formatIssCoordinate(latitude, "N", "S")}</dd></div>
          <div><dt>Longitude</dt><dd>{formatIssCoordinate(longitude, "E", "W")}</dd></div>
          <div><dt>Altitude</dt><dd>{number.format(altitudeKm)} km</dd></div>
          <div><dt>Speed</dt><dd>{speed.format(speedKph)} km/h</dd></div>
          <div><dt>Elements epoch</dt><dd><time dateTime={epoch}>{epochFormat.format(new Date(epoch))} UTC</time></dd></div>
        </dl>
        {crew?.shipped && <PanelViewLink href="/consoles/launches-crew">Tiangong crew</PanelViewLink>}
      </div>
    </div>
  );
}
