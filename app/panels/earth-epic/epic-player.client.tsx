"use client";

import Image from "next/image";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { EarthGlyph } from "@/components/earth/earth-glyph";
import type { EpicImage } from "@/lib/server/sources/epic";
import styles from "./epic.module.css";

const motionPreference = "(prefers-reduced-motion: reduce)";
const dayFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

function subscribeToMotion(notify: () => void) {
  const media = window.matchMedia(motionPreference);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function readMotionPreference() {
  return window.matchMedia(motionPreference).matches;
}

function EpicPicture({ image }: { image: EpicImage }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={styles.disk} data-image-state={failed ? "error" : undefined}>
      {failed ? <p className={styles.placeholder} role="status"><EarthGlyph name="epic" /> EPIC frame unavailable.</p> : (
        <Image src={image.src} alt="Natural-color view of the full Earth from DSCOVR" fill unoptimized
          onError={() => setFailed(true)} />
      )}
    </div>
  );
}

export function EpicPlayer({ date, images }: { date: string; images: EpicImage[] }) {
  const sliderId = useId();
  const [chosenIndex, setChosenIndex] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const reduce = useSyncExternalStore(subscribeToMotion, readMotionPreference, () => false);
  const latestIndex = images.length - 1;
  const index = Math.min(chosenIndex ?? latestIndex, latestIndex);
  const active = playing && !reduce && latestIndex > 0;
  const image = images[index];
  const time = `${image.capturedAt.slice(11, 19)} UTC`;

  useEffect(() => {
    if (!active) return;
    const interval = window.setInterval(() => {
      setChosenIndex((current) => ((current ?? latestIndex) + 1) % (latestIndex + 1));
    }, 1_000);
    return () => window.clearInterval(interval);
  }, [active, latestIndex]);

  const latitude = `${Math.abs(image.latitude).toFixed(2)}° ${image.latitude < 0 ? "S" : "N"}`;
  const longitude = `${Math.abs(image.longitude).toFixed(2)}° ${image.longitude < 0 ? "W" : "E"}`;

  return (
    <figure className={styles.player}>
      <p className={styles.latest}>Latest available day: <time dateTime={date}>{dayFormat.format(new Date(date))}</time></p>
      <EpicPicture key={image.src} image={image} />
      <div className={styles.controls}>
        <div className={styles.scrubberLabel}>
          <label htmlFor={sliderId}>EPIC frame</label>
          <output htmlFor={sliderId} aria-live={active ? "off" : "polite"} aria-atomic="true">
            <time dateTime={image.capturedAt}>{time}</time>
          </output>
        </div>
        <input id={sliderId} type="range" min={0} max={latestIndex} value={index}
          aria-valuetext={time} disabled={latestIndex === 0} onChange={(event) => {
            setPlaying(false);
            setChosenIndex(event.currentTarget.valueAsNumber);
          }} />
        {latestIndex > 0 && <button type="button" className={styles.play}
          onClick={() => setPlaying((value) => !value)}>{active ? "Pause time-lapse" : "Play time-lapse"}</button>}
      </div>
      <figcaption className={styles.caption}>
        <a href="https://epic.gsfc.nasa.gov/">NASA EPIC</a> camera on NOAA&apos;s DSCOVR, about 1.5 million km away at
        Lagrange point 1. Centered on {latitude}, {longitude}.
      </figcaption>
    </figure>
  );
}
