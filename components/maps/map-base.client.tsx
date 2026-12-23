"use client";

import {
  AttributionControl, Map as MapLibreMap, NavigationControl, setWorkerUrl,
  type MapOptions, type RasterLayerSpecification, type StyleSpecification,
} from "maplibre-gl";
import { useEffect, useEffectEvent, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { earthImageryLayer, earthImagerySource } from "./earth-imagery";
import type { LayerStyle, MapLayer } from "./layers/style-layer";

type MapSetup = {
  projection: "globe" | "mercator";
  backgroundId: string;
  camera: Pick<MapOptions, "center" | "zoom" | "bounds" | "fitBoundsOptions" | "renderWorldCopies">;
  imageryPaint?: RasterLayerSpecification["paint"];
  showDefaultImagery?: boolean;
  overlay?: Partial<LayerStyle>;
  fitGlobe?: { minInitialSize: number; zoomForSize: (size: number) => number };
};

const noLayers: readonly MapLayer[] = [];

function mapStyle({ projection, backgroundId, imageryPaint, showDefaultImagery = true, overlay }: MapSetup): StyleSpecification {
  return {
    version: 8,
    projection: { type: projection },
    sky: projection === "globe" ? {
      "atmosphere-blend": 0.32,
      "horizon-color": "#36545d",
      "sky-color": "#071116",
      "sky-horizon-blend": 0.12,
    } : undefined,
    sources: { ...(showDefaultImagery ? { "earth-imagery": earthImagerySource } : {}), ...overlay?.sources },
    layers: [
      { id: backgroundId, type: "background", paint: { "background-color": "#102025" } },
      ...(showDefaultImagery ? [{ ...earthImageryLayer, paint: { ...earthImageryLayer.paint, ...imageryPaint } }] : []),
      ...(overlay?.layers ?? []),
    ],
  };
}

export function MapBase({
  className, label, configure, onReady, onUnavailable, layers = noLayers,
}: {
  className: string;
  label: string;
  configure: () => MapSetup;
  onReady: (map: MapLibreMap) => void | (() => void);
  onUnavailable: () => void;
  layers?: readonly MapLayer[];
}) {
  const container = useRef<HTMLDivElement>(null);
  const mountedMap = useRef<{ map: MapLibreMap; styleReady: boolean; removeLayers?: () => void } | null>(null);
  const getSetup = useEffectEvent(configure);
  const ready = useEffectEvent(onReady);
  const unavailable = useEffectEvent(onUnavailable);
  const canvasLabel = useEffectEvent(() => label);

  useEffect(() => {
    const host = container.current;
    if (!host) return;
    const setup = getSetup();
    const size = () => Math.min(host.clientHeight, host.clientWidth);
    let fittedSize = Math.max(setup.fitGlobe?.minInitialSize ?? 1, size());
    // Turbopack serves the worker as a separate, hashed asset.
    setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: host,
        style: mapStyle(setup),
        ...setup.camera,
        ...(setup.fitGlobe && { zoom: setup.fitGlobe.zoomForSize(fittedSize) }),
        minZoom: -2,
        maxZoom: 8,
        maxPitch: 0,
        dragRotate: false,
        scrollZoom: false,
        attributionControl: false,
      });
    } catch {
      const frame = requestAnimationFrame(() => unavailable());
      return () => cancelAnimationFrame(frame);
    }

    const runtime: NonNullable<typeof mountedMap.current> = { map, styleReady: false };
    mountedMap.current = runtime;
    map.on("style.load", () => { runtime.styleReady = true; });
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new AttributionControl({ compact: false }), "bottom-right");
    map.getCanvas().setAttribute("aria-label", canvasLabel());
    if (setup.fitGlobe) {
      map.on("resize", () => {
        const nextSize = size();
        if (nextSize <= 0 || nextSize === fittedSize) return;
        const zoom = map.getZoom() + Math.log2(nextSize / fittedSize);
        fittedSize = nextSize;
        // Resize corrections are immediate. MapLibre honors reduced motion for animated controls.
        map.jumpTo({ zoom });
      });
    }

    const dispose = ready(map);
    return () => {
      dispose?.();
      runtime.removeLayers?.();
      mountedMap.current = null;
      map.remove();
    };
  }, []);

  useEffect(() => {
    const runtime = mountedMap.current;
    if (!runtime || layers.length === 0) return;
    const { map } = runtime;
    let attached = false;
    function add() {
      map.off("style.load", add);
      for (const layer of layers) layer.add(map);
      attached = true;
    }
    if (runtime.styleReady) add();
    else map.on("style.load", add);

    const remove = () => {
      map.off("style.load", add);
      if (attached) {
        for (const layer of [...layers].reverse()) layer.remove(map);
      }
      runtime.removeLayers = undefined;
    };
    runtime.removeLayers = remove;
    return () => {
      if (runtime.removeLayers === remove) remove();
    };
  }, [layers]);

  return <div className={className} ref={container} />;
}
