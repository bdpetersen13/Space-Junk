"use client";

import { Marker, type Map as MapLibreMap } from "maplibre-gl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useEarthFocus, type EarthTarget } from "@/components/earth/earth-focus.client";
import { MapBase } from "@/components/maps/map-base.client";
import { makeEarthStyle, showEarthLayers, updateEarthData, updateEarthMinute } from "@/components/maps/layers/earth-overlays";
import { enableNightLightsProtocol } from "@/components/maps/layers/night-lights";
import { subsolarPoint } from "@/lib/sources/solar/terminator";
import type { EarthFeature, EarthNowData } from "./data";
import { EarthLegend, LayersPanel, layersCopy } from "./layers-panel.client";
import { parseEarthLayers, setEarthLayer, type EarthLayer } from "./layers";
import styles from "./earth-now.module.css";

const minuteMs = 60_000;
const observedDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", day: "numeric", month: "short", year: "numeric", hour: "2-digit",
  minute: "2-digit", hourCycle: "h23", timeZoneName: "short",
});
const sourceText: Record<EarthTarget["layer"], string> = {
  quakes: "USGS event", eonet: "Event source", gdacs: "GDACS report", cyclones: "Public advisory",
};

function addFeatureMarker(map: MapLibreMap, feature: EarthFeature, select: (feature: EarthFeature, element: HTMLButtonElement) => void) {
  const button = document.createElement("button");
  button.className = styles.marker;
  button.type = "button";
  button.dataset.layer = feature.layer;
  if (feature.badge) button.dataset.alert = feature.badge;
  button.setAttribute("aria-label", [feature.title, feature.detail].filter(Boolean).join(", "));
  if (feature.icon) {
    // A DOM marker needs an element with a stable hit target and accessible label.
    const icon = document.createElement("img");
    icon.src = feature.icon;
    icon.alt = "";
    button.append(icon);
  }
  button.addEventListener("click", () => select(feature, button));
  return new Marker({ element: button, opacityWhenCovered: "0" })
    .setLngLat([feature.longitude, feature.latitude]).addTo(map);
}

export function EarthGlobe({ data, now, expanded }: { data: EarthNowData; now: number; expanded: boolean }) {
  const map = useRef<MapLibreMap>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const markerOpener = useRef<HTMLElement | null>(null);
  const handledFocus = useRef<number>(0);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [selectedFeature, setSelectedFeature] = useState<EarthTarget | null>(null);
  const [minute, setMinute] = useState(Math.floor(now / minuteMs));
  const [mapLayers] = useState(() => makeEarthStyle(data, minute));

  const { focus } = useEarthFocus();
  const search = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const rawLayers = search.get("layers");
  const [draft, setDraft] = useState<{ previous: string | null; layers: EarthLayer[] }>();
  if (draft && draft.previous !== rawLayers) setDraft(undefined);
  const selection = draft?.previous === rawLayers ? draft.layers : parseEarthLayers(rawLayers);
  const selectionKey = selection.join(",");
  const [rasterNotice, setRasterNotice] = useState<string>();

  function changeLayer(id: EarthLayer, checked: boolean) {
    const current = draft?.previous === rawLayers ? draft.layers : parseEarthLayers(rawLayers);
    const { selection: next, dropped } = setEarthLayer(current, id, checked);
    if (next.join(",") === current.join(",")) return;
    setDraft({ previous: rawLayers, layers: next });
    if (!checked && selectedFeature?.layer === id) setSelectedFeature(null);
    setRasterNotice(dropped ? `${layersCopy[dropped].name} turned off. The globe displays up to three imagery layers.` : undefined);
    const params = new URLSearchParams(search.toString());
    params.set("layers", next.join(","));
    router.replace(`${pathname}?${params}${window.location.hash}`, { scroll: false });
  }

  function showFeature(feature: EarthTarget, opener: HTMLElement | null) {
    markerOpener.current = opener;
    setSelectedFeature(feature);
  }

  function closeFeature() {
    setSelectedFeature(null);
    if (markerOpener.current?.isConnected) markerOpener.current.focus({ preventScroll: true });
  }

  const activateFocus = useEffectEvent(() => {
    if (!focus || handledFocus.current === focus.sequence || status === "loading") return;
    handledFocus.current = focus.sequence;
    const feature = data.features.find(({ id, layer }) => id === focus.id && layer === focus.layer) ?? focus;
    changeLayer(feature.layer, true);
    showFeature(feature, document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const globe = map.current;
    if (globe) {
      const position = { center: [feature.longitude, feature.latitude] as [number, number], zoom: Math.max(globe.getZoom(), 1.4) };
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) globe.jumpTo(position);
      else globe.easeTo({ ...position, duration: 650 });
    }
    document.getElementById("earth-now-heading")?.scrollIntoView({ block: "nearest" });
  });

  useEffect(() => {
    if (!focus) return;
    const frame = requestAnimationFrame(activateFocus);
    return () => cancelAnimationFrame(frame);
  }, [focus, status]);

  useEffect(() => {
    if (selectedFeature) closeButton.current?.focus({ preventScroll: true });
  }, [selectedFeature]);

  useEffect(() => {
    function tick() {
      setMinute(Math.floor(Date.now() / minuteMs));
      timer = setTimeout(tick, minuteMs - Date.now() % minuteMs);
    }
    let timer = setTimeout(tick, minuteMs - Date.now() % minuteMs);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (status === "ready" && map.current) updateEarthData(map.current, data);
  }, [status, data]);

  useEffect(() => {
    if (status === "ready" && map.current) updateEarthMinute(map.current, data, minute);
  }, [status, data, minute]);

  useEffect(() => {
    if (status === "ready" && map.current) showEarthLayers(map.current, parseEarthLayers(selectionKey), Boolean(data.imerg));
  }, [status, selectionKey, data.imerg, data.trueColor]);

  useEffect(() => {
    const globe = map.current;
    if (status !== "ready" || !globe) return;
    const layers = parseEarthLayers(selectionKey);
    const markers = data.features.filter(({ layer }) => layers.includes(layer))
      .map((feature) => addFeatureMarker(globe, feature, showFeature));
    return () => { for (const marker of markers) marker.remove(); };
  }, [status, data.features, selectionKey]);

  const visibleFeature = selectedFeature && selection.includes(selectedFeature.layer) ? selectedFeature : null;
  const focusTime = visibleFeature?.observedAt;
  const showFallback = !data.trueColor && selection.includes("truecolor");
  const preservedQuery = search.toString();
  const listHref = expanded
    ? `/consoles/earth${preservedQuery ? `?${preservedQuery}` : ""}#earth-quakes-heading`
    : "#earth-quakes-heading";

  return (
    <div className={styles.content}>
      <div className={styles.stage}>
        <div className={expanded ? `${styles.viewport} ${styles.expanded}` : styles.viewport}
          data-earth-viewport="" data-map-status={status} data-imagery={data.trueColor ? "truecolor" : "blue-marble"}>
          <MapBase className={styles.map}
            label="Interactive Earth globe with current imagery and natural hazards"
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
            <p className={styles.mapMessage} role="status">
              {status === "loading" ? "Loading Earth globe…" : "Globe unavailable on this device."}
            </p>
          )}
          {visibleFeature && (
            <article className={styles.popup} aria-label={visibleFeature.title}
              onKeyDown={(event) => { if (event.key === "Escape") closeFeature(); }}>
              <button ref={closeButton} type="button" aria-label="Close event details" onClick={closeFeature}>×</button>
              <strong>{visibleFeature.title}</strong>
              {visibleFeature.detail && <p>{visibleFeature.detail}</p>}
              {focusTime !== undefined && <time dateTime={new Date(focusTime).toISOString()}>{observedDate.format(focusTime)}</time>}
              {visibleFeature.href && <a href={visibleFeature.href} target="_blank" rel="noreferrer">
                {visibleFeature.layer === "cyclones" && visibleFeature.id.startsWith("TC-") ? "GDACS report" : sourceText[visibleFeature.layer]}
              </a>}
            </article>
          )}
        </div>
        <LayersPanel state={data.state} selection={selection} onToggle={changeLayer} />
      </div>
      {showFallback && <p className={styles.notice} role="status">Today&apos;s imagery unavailable: showing Blue Marble</p>}
      {rasterNotice && <p className={styles.notice} role="status">{rasterNotice}</p>}
      <div className={styles.footer}>
        <EarthLegend selection={selection} />
        <a className={styles.listLink} href={listHref}>View as list</a>
      </div>
    </div>
  );
}
