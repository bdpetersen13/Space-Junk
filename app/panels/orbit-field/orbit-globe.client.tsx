"use client";

import Globe, { type GlobeInstance } from "globe.gl";
import { useEffect, useEffectEvent, useRef } from "react";
import type { Color, Material, PerspectiveCamera } from "three";
import type { OrbitClass } from "@/lib/sources/celestrak/compact";
import type { SetId } from "@/lib/sources/celestrak/sets";
import { classes, classNames, type OrbitObject } from "./orbit-field-data";
import type { OrbitPosition } from "./propagation-types";
import styles from "./orbit-field.module.css";

type Particle = OrbitPosition & { object: OrbitObject };
type Group = { kind: OrbitClass; particles: Particle[]; selected: boolean };
type Path = { points: OrbitPosition[]; ground: boolean };
export type OrbitGlobeProps = {
  objects: OrbitObject[];
  paths: { id: number; points: OrbitPosition[] }[];
  selected: number[];
  view: "leo" | "geo";
  cloud?: { set: SetId; inclination: number; sequence: number };
  highlighted?: SetId;
  reduced: boolean;
  monitorActive: boolean;
  paused?: boolean;
  spin?: boolean;
  onSelect: (id: number) => void;
  onUnavailable: () => void;
  onOverBudget: () => void;
};

const earthRadius = 6_371;
const sizes = { station: 6, payload: 2.5, "rocket-body": 3, debris: 1.75, unknown: 1.75 };

export default function OrbitGlobe({
  objects, paths, selected, view, cloud, highlighted, reduced, monitorActive, paused = false, spin = false,
  onSelect, onUnavailable, onOverBudget,
}: OrbitGlobeProps) {
  const container = useRef<HTMLDivElement>(null);
  const scene = useRef<GlobeInstance | null>(null);
  const unavailable = useEffectEvent(onUnavailable);
  const select = useEffectEvent(onSelect);
  const overBudget = useEffectEvent(onOverBudget);
  const accent = useRef("");

  useEffect(() => {
    const host = container.current;
    if (!host) return;
    let globe: GlobeInstance;
    try {
      globe = new Globe(host, { animateIn: false, rendererConfig: { antialias: true, alpha: true } });
    } catch {
      unavailable();
      return;
    }
    scene.current = globe;
    const tokens = getComputedStyle(host);
    const colors = new Map(classes.map((kind) => [kind, tokens.getPropertyValue(`--orbit-${kind}`).trim()]));
    accent.current = tokens.getPropertyValue("--accent-soft").trim();

    globe
      .globeImageUrl("/assets/orbit-textures/blue-marble-2048.jpg")
      .backgroundColor("rgba(0,0,0,0)")
      .showAtmosphere(true)
      .atmosphereColor(accent.current)
      .atmosphereAltitude(0.105)
      .particlesList((value: object) => (value as Group).particles)
      .particlesSize((value: object) => {
        const { kind, selected } = value as Group;
        return selected ? Math.max(sizes[kind], 5) : sizes[kind];
      })
      .particlesSizeAttenuation(false)
      .particlesColor((value: object) => {
        const { kind, selected } = value as Group;
        return (selected ? accent.current : colors.get(kind)) || "#aab9c1";
      })
      .particleLat("lat")
      .particleLng("lng")
      .particleAltitude((point: object) => (point as Particle).altitude / earthRadius)
      .particleLabel((value: object) => {
        const { object } = value as Particle;
        const label = document.createElement("span");
        label.textContent = `${object.name} · ${classNames[object.class]}`;
        return label;
      })
      .onParticleClick((point) => select((point as Particle).object.id))
      .pathPoints("points")
      .pathPointLat("lat")
      .pathPointLng("lng")
      .pathPointAlt((point: OrbitPosition) => point.altitude / earthRadius)
      .pathColor(() => accent.current)
      .pathDashLength((path: object) => (path as Path).ground ? 0.018 : 1)
      .pathDashGap((path: object) => (path as Path).ground ? 0.014 : 0)
      .pathTransitionDuration(0)
      .htmlLat("lat")
      .htmlLng("lng")
      .htmlAltitude((point: object) => (point as Particle).altitude / earthRadius)
      .htmlTransitionDuration(0)
      .htmlElement((value) => {
        const { object } = value as Particle;
        const marker = document.createElement("img");
        const directory = object.id === 25544 ? "iss-icons" : "orbit-icons";
        const name = object.id === 25544 ? "iss-marker" : object.id === 48274 ? "tiangong-marker" : "satellite-marker";
        marker.src = `/assets/${directory}/${name}.png`;
        marker.srcset = `/assets/${directory}/${name}@2x.png 2x`;
        marker.alt = `${object.name} position (computed)`;
        marker.width = marker.height = 30;
        marker.className = styles.marker;
        return marker;
      });

    (globe.globeMaterial() as Material & { color?: Color }).color?.setScalar(0.55);
    const controls = globe.controls();
    controls.maxDistance = 1_600;
    const camera = globe.camera() as PerspectiveCamera;
    camera.far = 4_000;
    camera.updateProjectionMatrix();

    const renderer = globe.renderer();
    const canvas = renderer.domElement;
    canvas.addEventListener("webglcontextlost", unavailable);
    canvas.setAttribute("aria-hidden", "true");

    function resize() {
      if (host) globe.width(host.clientWidth).height(host.clientHeight);
    }
    const size = new ResizeObserver(resize);
    size.observe(host);
    resize();

    return () => {
      size.disconnect();
      canvas.removeEventListener("webglcontextlost", unavailable);
      globe._destructor();
      renderer.dispose();
      host.replaceChildren();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    function visibility() {
      if (document.hidden || paused) scene.current?.pauseAnimation();
      else scene.current?.resumeAnimation();
    }
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [paused]);

  useEffect(() => {
    const controls = scene.current?.controls();
    if (!controls) return;
    controls.autoRotate = spin;
    controls.autoRotateSpeed = 0.5;
  }, [spin]);

  useEffect(() => {
    scene.current?.pointOfView({ altitude: view === "geo" ? 9 : 2.2 }, reduced ? 0 : 1_000);
  }, [view, reduced]);

  useEffect(() => {
    if (cloud) {
      const latitude = Math.min(cloud.inclination, 180 - cloud.inclination);
      scene.current?.pointOfView({ lat: latitude, altitude: 2.2 }, reduced ? 0 : 1_000);
    }
  }, [cloud, reduced]);

  useEffect(() => {
    const globe = scene.current;
    if (!globe) return;
    const groups = new Map<string, Group>();
    const markers: Particle[] = [];
    for (const object of objects) {
      if (!object.position) continue;
      const isSelected = selected.includes(object.id);
      const emphasize = isSelected || object.set === highlighted;
      const key = `${object.class}:${emphasize}`;
      let group = groups.get(key);
      if (!group) {
        group = { kind: object.class, particles: [], selected: emphasize };
        groups.set(key, group);
      }
      const particle = { ...object.position, object };
      group.particles.push(particle);
      if (isSelected || object.class === "station") markers.push(particle);
    }
    globe.particlesData([...groups.values()]);
    globe.htmlElementsData(markers);
  }, [objects, selected, highlighted]);

  useEffect(() => {
    scene.current?.pathsData(paths.filter(({ id }) => selected.includes(id)).flatMap(({ points }) => [
      { points, ground: false },
      { points: points.map((point) => ({ ...point, altitude: earthRadius * 0.001 })), ground: true },
    ]));
  }, [paths, selected]);

  useEffect(() => {
    if (!monitorActive) return;
    let frame = 0;
    let started = 0;
    let count = 0;
    function sample(time: number) {
      if (document.hidden) {
        started = 0;
        count = 0;
      } else {
        if (!started) started = time;
        count += 1;
        if (time - started >= 5_000) {
          if ((time - started) / count > 25) overBudget();
          return;
        }
      }
      frame = requestAnimationFrame(sample);
    }
    frame = requestAnimationFrame(sample);
    return () => cancelAnimationFrame(frame);
  }, [monitorActive]);

  return <div className={styles.scene} ref={container} />;
}
