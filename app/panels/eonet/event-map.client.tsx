"use client";

import type { FeatureCollection } from "geojson";
import {
  AttributionControl, LngLatBounds, Map as MapLibreMap, NavigationControl, setWorkerUrl,
  type ExpressionSpecification, type GeoJSONSource, type MapOptions, type StyleSpecification, type SymbolLayerSpecification,
} from "maplibre-gl";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { PanelView } from "@/components/dashboard/panel-frame";
import { earthImageryLayer, earthImagerySource } from "@/components/maps/earth-imagery";
import { categoryMarkers, getMapEvents, type EonetFeed, type MapEvent } from "./events";
import styles from "./eonet.module.css";

const sourceId = "eonet-events";
const locationsId = "eonet-locations";
const tracksId = "eonet-track-markers";
const neutralId = "other";
const observedFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});

function sourceData(feed: EonetFeed): FeatureCollection {
  // MapLibre supports null geometries at runtime but excludes them from its source type.
  return feed as FeatureCollection;
}

function mapStyle(feed: EonetFeed, expanded: boolean): StyleSpecification {
  return {
    version: 8,
    projection: { type: expanded ? "globe" : "mercator" },
    sky: expanded ? {
      "atmosphere-blend": 0.32,
      "horizon-color": "#36545d",
      "sky-color": "#071116",
      "sky-horizon-blend": 0.12,
    } : undefined,
    sources: {
      "earth-imagery": earthImagerySource,
      [sourceId]: { type: "geojson", data: sourceData(feed), generateId: true, attribution: "Events: NASA EONET" },
    },
    layers: [
      { id: "ocean", type: "background", paint: { "background-color": "#102025" } },
      {
        ...earthImageryLayer,
        paint: {
          ...earthImageryLayer.paint,
          "raster-brightness-max": 0.49,
          "raster-saturation": -0.75,
          "raster-opacity": 0.82,
        },
      },
    ],
  };
}

function iconExpression(events: MapEvent[]): ExpressionSpecification {
  // Native source IDs are the index of the original GeoJSON feature.
  const [first, ...rest] = Object.keys(categoryMarkers).flatMap((category) => {
    const ids = events.filter((event) => event.category === category).map((event) => event.featureIndex);
    return ids.length > 0 ? [{ ids, category }] : [];
  });
  if (!first) return ["image", neutralId];
  const category: ExpressionSpecification = [
    "match", ["id"], first.ids, first.category, ...rest.flatMap((group) => [group.ids, group.category]), neutralId,
  ];
  return ["coalesce", ["image", category], ["image", neutralId]];
}

function markerLayers(events: MapEvent[], view: PanelView): SymbolLayerSpecification[] {
  const iconImage = iconExpression(events);
  return [locationsId, tracksId].map((id) => {
    const track = id === tracksId;
    const ids = events.filter((event) => (event.geometry.type === "LineString") === track)
      .map((event) => event.featureIndex);
    return {
      id,
      type: "symbol",
      source: sourceId,
      filter: ["in", ["id"], ["literal", ids]],
      layout: {
        "symbol-placement": track ? "line-center" : "point",
        "icon-image": iconImage,
        "icon-size": view === "expanded" ? 1.1 : 0.9,
        "icon-rotation-alignment": "viewport",
        "icon-allow-overlap": true,
      },
    };
  });
}

function addNeutralMarker(map: MapLibreMap) {
  const canvas = document.createElement("canvas");
  canvas.width = 40;
  canvas.height = 40;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.beginPath();
  context.arc(20, 20, 7, 0, Math.PI * 2);
  context.fillStyle = "#a2b5ba";
  context.fill();
  context.strokeStyle = "#071116";
  context.lineWidth = 2;
  context.stroke();
  map.addImage(neutralId, context.getImageData(0, 0, 40, 40));
}

function focusEvent(map: MapLibreMap, { geometry }: MapEvent) {
  if (geometry.type === "Point") {
    const [lng, lat] = geometry.coordinates;
    map.easeTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 4) });
    return;
  }
  const coordinates = geometry.type === "Polygon" ? geometry.coordinates[0] : geometry.coordinates;
  const [firstLongitude] = coordinates[0];
  const bounds = new LngLatBounds();
  for (const [longitude, latitude] of coordinates) {
    const nearest = longitude + 360 * Math.round((firstLongitude - longitude) / 360);
    bounds.extend([nearest, latitude]);
  }
  map.fitBounds(bounds, { padding: 32, maxZoom: 7 });
}

function EventDetails({ event, onClose }: { event: MapEvent; onClose?: () => void }) {
  const Heading = onClose ? "h2" : "h3";
  return (
    <div className={styles.details} aria-live="polite">
      <div className={styles.detailsHeader}>
        <Heading>{event.title}</Heading>
        {onClose && (
          <button type="button" className={styles.close} aria-label="Close event details" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        )}
      </div>
      <p className={styles.metadata}>
        <span>{event.categoryTitle}</span>
        {event.observedAt !== undefined && (
          <time dateTime={new Date(event.observedAt).toISOString()}>{observedFormat.format(event.observedAt)}</time>
        )}
      </p>
      {onClose && event.description && <p>{event.description}</p>}
      {onClose && event.sourceUrl && <a href={event.sourceUrl} target="_blank" rel="noreferrer">View source</a>}
    </div>
  );
}

export function EventMap({ feed, view }: { feed: EonetFeed; view: PanelView }) {
  const host = useRef<HTMLDivElement>(null);
  const runtime = useRef<{ map: MapLibreMap; feed: EonetFeed } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [selectedId, setSelectedId] = useState("");
  const events = useMemo(() => getMapEvents(feed), [feed]);
  const currentData = useEffectEvent(() => ({ feed, events }));
  const selected = events.find((event) => event.id === selectedId);
  const expanded = view === "expanded";

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const initial = currentData();
    const mapSize = () => Math.max(1, Math.min(container.clientWidth, container.clientHeight));
    let globeSize = mapSize();
    const overview: Pick<MapOptions, "center" | "zoom" | "bounds" | "fitBoundsOptions"> = expanded
      ? { center: [0, 0], zoom: Math.log2(globeSize * 0.9 * Math.PI / 512) }
      : { bounds: [[-180, -77], [180, 80]], fitBoundsOptions: { padding: 12 } };
    setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container,
        style: mapStyle(initial.feed, expanded),
        ...overview,
        minZoom: -2,
        maxZoom: 8,
        maxPitch: 0,
        dragRotate: false,
        scrollZoom: false,
        attributionControl: false,
        renderWorldCopies: false,
      });
    } catch {
      const frame = requestAnimationFrame(() => setStatus("unavailable"));
      return () => cancelAnimationFrame(frame);
    }

    let disposed = false;
    const initialRuntime = { map, feed: initial.feed };
    runtime.current = initialRuntime;
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new AttributionControl({ compact: false }), "bottom-right");
    map.getCanvas().setAttribute("aria-label", expanded
      ? "Interactive Earth globe of open events"
      : "Interactive world map of open Earth events");
    if (expanded) {
      map.on("resize", () => {
        const nextSize = mapSize();
        if (nextSize === globeSize) return;
        const zoom = map.getZoom() + Math.log2(nextSize / globeSize);
        globeSize = nextSize;
        map.jumpTo({ zoom });
      });
    }
    map.once("load", async () => {
      addNeutralMarker(map);
      const images = await Promise.allSettled(Object.entries(categoryMarkers).map(async ([name, path]) => ({
        name, image: (await map.loadImage(path)).data,
      })));
      if (disposed) return;
      for (const image of images) {
        if (image.status === "fulfilled") map.addImage(image.value.name, image.value.image, { pixelRatio: 5 });
      }

      const layers = markerLayers(initial.events, view);
      for (const layer of layers) map.addLayer(layer);
      const layerIds = layers.map((layer) => layer.id);
      map.on("mouseenter", layerIds, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", layerIds, () => { map.getCanvas().style.cursor = ""; });
      map.on("click", layerIds, (event) => {
        const eventId: unknown = event.features?.[0]?.properties.id;
        if (typeof eventId === "string") setSelectedId(eventId.trim());
      });
      setStatus("ready");
    });

    return () => {
      disposed = true;
      runtime.current = null;
      map.remove();
    };
  }, [expanded, view]);

  useEffect(() => {
    const current = runtime.current;
    if (!current || current.feed === feed || status !== "ready") return;
    const { map } = current;
    const source = map.getSource<GeoJSONSource>(sourceId);
    if (!source) return;
    current.feed = feed;
    void source.setData(sourceData(feed)).catch(() => setStatus("unavailable"));
    for (const layer of markerLayers(events, view)) {
      map.setFilter(layer.id, layer.filter);
      map.setLayoutProperty(layer.id, "icon-image", layer.layout?.["icon-image"]);
    }
  }, [events, feed, status, view]);

  function selectEvent(id: string) {
    setSelectedId(id);
    const event = events.find((item) => item.id === id);
    if (runtime.current && event) focusEvent(runtime.current.map, event);
  }

  function closeDetails() {
    setSelectedId("");
    runtime.current?.map.getCanvas().focus({ preventScroll: true });
  }

  return (
    <div className={styles.explorer} data-map-status={status}>
      <div className={styles.viewport}>
        <div ref={host} className={styles.map} />
        {status !== "ready" && (
          <p className={styles.mapMessage} role="status">
            {status === "loading" ? "Loading event map…" : "Map unavailable on this device."}
          </p>
        )}
      </div>
      <div className={expanded ? styles.keyboardPicker : styles.compact}>
        <label>
          <span className="sr-only">Show active event</span>
          <select value={selected?.id ?? ""} onChange={(event) => selectEvent(event.target.value)}>
            <option value="">Choose an active event</option>
            {events.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        {!expanded && selected && <EventDetails event={selected} />}
      </div>
      {expanded && selected && (
        <aside className={styles.sidebar} aria-label="Earth event details">
          <EventDetails event={selected} onClose={closeDetails} />
        </aside>
      )}
    </div>
  );
}
