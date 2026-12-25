"use client";

import Image from "next/image";
import { useSkyLocation } from "@/app/panels/sky-location/location-store.client";
import { SkyGlyph } from "./sky-glyph";
import styles from "./location-prompt.module.css";

export function LocationPrompt({ message }: { message: string }) {
  const { requestGeolocation, setInputMode, geoBusy } = useSkyLocation();

  function focusLocationBar(mode: "city" | "coords") {
    setInputMode(mode);
    const bar = document.querySelector('[data-panel="sky-location"]');
    bar?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  return (
    <div className={styles.prompt} role="status">
      <Image
        className={styles.icon}
        src="/assets/sky-icons/location-off.png"
        width={200}
        height={200}
        alt=""
        unoptimized
      />
      <p className={styles.message}>{message}</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.actionButton}
          disabled={geoBusy}
          onClick={requestGeolocation}
        >
          <SkyGlyph name="location" />
          <span>{geoBusy ? "Locating…" : "Use my location"}</span>
        </button>
        <button
          type="button"
          className={styles.actionButton}
          onClick={() => focusLocationBar("city")}
        >
          Pick a city
        </button>
        <button
          type="button"
          className={styles.actionButton}
          onClick={() => focusLocationBar("coords")}
        >
          Enter coordinates
        </button>
      </div>
    </div>
  );
}
