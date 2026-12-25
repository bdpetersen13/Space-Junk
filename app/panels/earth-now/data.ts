import "server-only";
import type { Geometry } from "geojson";
import { getEonetFeed } from "@/app/panels/eonet/data";
import { categoryMarkers, getMapEvents } from "@/app/panels/eonet/events";
import { getGdacs } from "@/lib/server/sources/gdacs";
import { getGibsBase, getGibsLayerDates } from "@/lib/server/sources/gibs";
import { getNhcStorms } from "@/lib/server/sources/nhc";
import { getOvationGrid } from "@/lib/server/sources/swpc-aurora";
import { getQuakes } from "@/lib/server/sources/usgs";
import { disasterTypes, type Disaster } from "@/lib/sources/gdacs/events";
import { trueColorAvailable } from "@/lib/sources/gibs/capabilities";
import { stormClassification } from "@/lib/sources/nhc/storms";
import type { PanelError } from "@/lib/panel-result";
import type { EarthTarget } from "@/components/earth/earth-focus.client";
import type { EarthLayer } from "./layers";

type RetrySource = "gibs" | "eonet" | "usgs" | "gdacs" | "nhc" | "ovation";
type LayerIssue = {
  source: RetrySource;
  error: PanelError;
  nextAttemptAt?: number;
};
type LayerState = {
  freshness?: { value: string; label: string };
  issues?: LayerIssue[];
  empty?: boolean;
};

export type EarthFeature = EarthTarget & {
  geometry?: Geometry;
  icon?: string;
  badge?: "Orange" | "Red";
  magnitude?: number;
};

const utcTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function stamp(value: string | number | undefined, prefix = ""): LayerState["freshness"] {
  if (value === undefined) return;
  const date = new Date(value);
  return { value: date.toISOString(), label: prefix + utcTime.format(date) + " UTC" };
}

function issue(source: RetrySource, error: PanelError & { nextAttemptAt?: number }): LayerIssue {
  return { source, error, nextAttemptAt: error.nextAttemptAt ?? (error.kind === "rate_limit" ? error.retryAt : undefined) };
}

const disasterIcons: Record<Disaster["type"], string> = {
  EQ: "/assets/earth-icons/earthquake.png", TC: "/assets/earth-icons/tropical-cyclone.png",
  FL: "/assets/earth-icons/flood.png", DR: "/assets/earth-icons/drought.png",
  VO: categoryMarkers.volcanoes, WF: categoryMarkers.wildfires,
};

function disasterFeature(event: Disaster, layer: "gdacs" | "cyclones"): EarthFeature {
  return {
    layer, id: event.id, longitude: event.longitude, latitude: event.latitude, title: event.name,
    detail: [disasterTypes[event.type], `${event.alert} alert`, event.severity].filter(Boolean).join(" · "),
    href: event.href, observedAt: event.updatedAt ?? event.endedAt ?? event.startedAt, icon: disasterIcons[event.type], badge: event.alert,
  };
}

export async function getEarthNow(now: number) {
  const [gibs, eonet, usgs, gdacs, nhc, aurora] = await Promise.all([
    getGibsLayerDates(), getEonetFeed(), getQuakes("4.5_day"), getGdacs(), getNhcStorms(), getOvationGrid(),
  ]);

  const dates = gibs.status === "ready" ? gibs.data : {};
  const trueColorDate = dates.truecolor;
  const trueColor = trueColorAvailable(trueColorDate, now) ? trueColorDate : undefined;
  const gibsIssues = gibs.status === "error" ? [issue("gibs", gibs)] : undefined;
  const gdacsIssues = gdacs.status === "error" ? [issue("gdacs", gdacs)] : [];
  const cycloneIssues = nhc.status === "error" ? [issue("nhc", nhc), ...gdacsIssues] : gdacsIssues;
  const cyclones = [
    ...(nhc.status === "ready" ? nhc.data.storms.map((storm): EarthFeature => ({
      layer: "cyclones", id: storm.id, longitude: storm.longitude, latitude: storm.latitude, title: storm.name,
      detail: `${stormClassification(storm.classification)} · ${storm.intensityKt} kt · ${storm.pressureMb} mb`,
      href: storm.advisoryUrl ?? storm.forecastUrl ?? undefined, observedAt: storm.updatedAt, icon: disasterIcons.TC,
    })) : []),
    ...(gdacs.status === "ready" ? gdacs.data.filter(({ type }) => type === "TC")
      .map((event) => disasterFeature(event, "cyclones")) : []),
  ];
  const stormTimes = nhc.status === "ready" ? nhc.data.storms.map(({ updatedAt }) => updatedAt) : [];
  const cells = aurora.status === "ready" ? aurora.data.cells : [];

  const state: Record<EarthLayer, LayerState> = {
    truecolor: {
      freshness: trueColorDate ? { value: trueColorDate, label: `Imagery date ${trueColorDate.slice(0, 10)}` } : undefined,
      issues: gibsIssues,
    },
    night: {}, terminator: {}, labels: {},
    eonet: eonet.status === "error" ? { issues: [issue("eonet", eonet)] } :
      { freshness: stamp(eonet.retrievedAt, "Updated "), empty: eonet.status === "empty" },
    quakes: usgs.status === "error" ? { issues: [issue("usgs", usgs)] } :
      { freshness: stamp(usgs.status === "ready" ? usgs.data.generatedAt : usgs.generatedAt, "Feed "), empty: usgs.status === "empty" },
    gdacs: gdacs.status === "error" ? { issues: gdacsIssues } :
      { freshness: stamp(gdacs.retrievedAt, "Updated "), empty: gdacs.status === "empty" },
    cyclones: {
      freshness: stormTimes.length ? stamp(Math.max(...stormTimes), "Advisory ") :
        stamp(gdacs.status === "ready" ? gdacs.retrievedAt : undefined, "Updated "),
      empty: !cycloneIssues.length && !cyclones.length,
      issues: cycloneIssues,
    },
    aurora: aurora.status === "error" ? { issues: [issue("ovation", aurora)] } :
      { freshness: stamp(aurora.data.forecastAt, "Forecast for "), empty: !cells.length },
    imerg: { freshness: stamp(dates.imerg), issues: gibsIssues, empty: !dates.imerg && !gibsIssues },
  };

  const features: EarthFeature[] = [
    ...(eonet.status === "ready" ? getMapEvents(eonet.data.feed).map((event): EarthFeature => {
      const geometry = event.geometry;
      const [longitude, latitude] = geometry.type === "Point" ? geometry.coordinates
        : geometry.type === "LineString" ? geometry.coordinates.at(-1)! : geometry.coordinates[0][0];
      return {
        layer: "eonet", id: event.id, longitude, latitude, title: event.title,
        detail: [event.categoryTitle, event.description].filter(Boolean).join(" · "),
        href: event.sourceUrl, observedAt: event.observedAt, geometry,
        icon: event.category === "other" ? undefined : categoryMarkers[event.category],
      };
    }) : []),
    ...(usgs.status === "ready" ? usgs.data.quakes.map((quake): EarthFeature => ({
      layer: "quakes", id: quake.id, longitude: quake.longitude, latitude: quake.latitude, title: quake.place,
      detail: `M ${quake.magnitude.toFixed(1)} · ${quake.depthKm} km deep`,
      href: quake.href ?? undefined, observedAt: quake.time, magnitude: quake.magnitude,
    })) : []),
    ...(gdacs.status === "ready" ? gdacs.data.map((event) => disasterFeature(event, "gdacs")) : []),
    ...cyclones,
  ];

  return { base: getGibsBase(), trueColor, imerg: dates.imerg, state, features, cells };
}

export type EarthNowData = Awaited<ReturnType<typeof getEarthNow>>;
