"use client";

import { Marker, type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PanelView } from "@/components/dashboard/panel-frame";
import { MapBase } from "@/components/maps/map-base.client";
import { NearEarthGlyph } from "@/components/near-earth/near-earth-glyph";
import type { FireballEvent } from "@/lib/sources/jpl/fireball";
import styles from "./neo-fireballs.module.css";

const utcFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export function FireballExplorer({
  events,
  view,
}: {
  events: readonly FireballEvent[];
  view: PanelView;
}) {
  const expanded = view === "expanded";
  const [mapStatus, setMapStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);

  const locatedEvents = useMemo(
    () => events.filter((event): event is FireballEvent & { lat: number; lon: number } => event.lat !== null && event.lon !== null),
    [events],
  );

  function selectEvent(event: FireballEvent) {
    setSelectedId((prev) => (prev === event.id ? prev : event.id));
    if (event.lat !== null && event.lon !== null && mapRef.current) {
      mapRef.current.easeTo({
        center: [event.lon, event.lat],
        zoom: Math.max(mapRef.current.getZoom(), 2.2),
      });
    }
  }

  function attachMap(map: MapLibreMap) {
    mapRef.current = map;
    map.once("load", () => {
      setMapStatus("ready");
    });
    return () => {
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];
      mapRef.current = null;
    };
  }

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const existing of markersRef.current) existing.remove();
    markersRef.current = [];

    for (const event of locatedEvents) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = styles.markerButton;
      btn.dataset.fireballMarker = event.id;
      const dateText = `${utcFormatter.format(event.observedAtMs)} UTC`;
      const aria = `Fireball ${dateText}, ${event.impactEnergyKt} kt`;
      btn.setAttribute("aria-label", aria);
      btn.title = `${aria} · ${event.locationLabel ?? ""}`;

      const img = document.createElement("img");
      img.src = "/assets/near-earth-icons/fireball.png";
      img.alt = "";
      img.width = 28;
      img.height = 28;
      btn.appendChild(img);

      const tooltip = document.createElement("span");
      tooltip.className = styles.markerTooltip;
      tooltip.textContent = `${dateText} · ${event.impactEnergyKt} kt`;
      btn.appendChild(tooltip);

      btn.addEventListener("click", () => {
        setSelectedId(event.id);
      });

      const marker = new Marker({ element: btn, anchor: "center" })
        .setLngLat([event.lon, event.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }

    return () => {
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];
    };
  }, [locatedEvents, mapStatus]);

  const selectedEvent = events.find((item) => item.id === selectedId) ?? null;

  return (
    <div className={expanded ? `${styles.body} ${styles.expandedBody}` : styles.body}>
      <div className={styles.mapViewport} data-map-status={mapStatus}>
        <MapBase
          key={view}
          className={styles.map}
          label="World map of recent JPL CNEOS fireball detections"
          configure={() => ({
            projection: "mercator",
            backgroundId: "fireball-ocean",
            camera: {
              bounds: [
                [-175, -70],
                [175, 75],
              ],
              fitBoundsOptions: { padding: 10 },
              renderWorldCopies: false,
            },
            imageryPaint: {
              "raster-brightness-max": 0.49,
              "raster-saturation": -0.75,
              "raster-opacity": 0.82,
            },
          })}
          onReady={attachMap}
          onUnavailable={() => setMapStatus("unavailable")}
        />
        {mapStatus === "unavailable" && (
          <p className={styles.mapFallback} role="status">
            Map preview unavailable on this device. All reported fireballs are listed below.
          </p>
        )}
      </div>

      {selectedEvent && (
        <div className={styles.selectedCard} role="region" aria-label="Selected fireball details">
          <div className={styles.selectedHeader}>
            <strong>
              <NearEarthGlyph name="fireball" className={styles.glyph} />
              {utcFormatter.format(selectedEvent.observedAtMs)} UTC
            </strong>
            <button
              type="button"
              className={styles.dismissButton}
              onClick={() => setSelectedId(null)}
              aria-label="Close fireball details"
            >
              ×
            </button>
          </div>
          <p className={styles.selectedMeta}>
            {selectedEvent.locationLabel ?? "Location not reported"} ·{" "}
            {selectedEvent.altKm !== null ? `${selectedEvent.altKm.toFixed(1)} km altitude` : "Altitude not reported"}
            {selectedEvent.velKmS !== null ? ` · ${selectedEvent.velKmS.toFixed(1)} km/s` : ""} ·{" "}
            {selectedEvent.energy10e10J} × 10¹⁰ J radiated · {selectedEvent.impactEnergyKt} kt impact energy
          </p>
        </div>
      )}

      <ul className={styles.list} aria-label="Recent fireball detections">
        {events.map((event) => {
          const isSelected = selectedId === event.id;
          return (
            <li
              key={event.id}
              className={isSelected ? `${styles.listItem} ${styles.selectedItem}` : styles.listItem}
              data-fireball-row={event.id}
            >
              <button
                type="button"
                className={styles.rowButton}
                onClick={() => selectEvent(event)}
              >
                <span className={styles.rowTop}>
                  <time dateTime={new Date(event.observedAtMs).toISOString()}>
                    {utcFormatter.format(event.observedAtMs)} UTC
                  </time>
                  <span className={styles.energy}>{event.impactEnergyKt} kt</span>
                </span>
                <span className={styles.rowMeta}>
                  <span>{event.locationLabel ?? "Location not reported"}</span>
                  {event.altKm !== null && <span> · {event.altKm.toFixed(1)} km alt</span>}
                  {event.velKmS !== null && <span> · {event.velKmS.toFixed(1)} km/s</span>}
                  <span> · {event.energy10e10J} × 10¹⁰ J</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <p className={styles.caption}>
        Bright meteors detected by U.S. government sensors, reported by JPL CNEOS. Most burn up harmlessly.
      </p>
    </div>
  );
}
