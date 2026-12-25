"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { SkyLocation } from "@/lib/sources/sky/location";
import styles from "./sky-location.module.css";

type CityRecord = {
  name: string;
  country: string;
  lat: number;
  lon: number;
};

let cachedCitiesPromise: Promise<CityRecord[]> | null = null;

function loadCities(): Promise<CityRecord[]> {
  if (!cachedCitiesPromise) {
    cachedCitiesPromise = import("./cities.json").then((mod) => mod.default as CityRecord[]);
  }
  return cachedCitiesPromise;
}

export function CityCombobox({
  onSelect,
  onCancel,
}: {
  onSelect: (loc: SkyLocation) => void;
  onCancel: () => void;
}) {
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [cities, setCities] = useState<CityRecord[] | null>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    let active = true;
    void loadCities().then((list) => {
      if (active) setCities(list);
    });
    inputRef.current?.focus();
    return () => {
      active = false;
    };
  }, []);

  const matches = useMemo(() => {
    if (!cities) return [];
    const q = query.trim().toLowerCase();
    if (!q) return cities.slice(0, 12);
    const starts: CityRecord[] = [];
    const contains: CityRecord[] = [];
    for (const city of cities) {
      const full = `${city.name}, ${city.country}`.toLowerCase();
      if (city.name.toLowerCase().startsWith(q) || full.startsWith(q)) {
        starts.push(city);
      } else if (full.includes(q)) {
        contains.push(city);
      }
      if (starts.length >= 12) break;
    }
    return [...starts, ...contains].slice(0, 12);
  }, [cities, query]);

  const safeActiveIndex = matches.length === 0 ? -1 : Math.min(activeIndex, matches.length - 1);
  const activeOptionId = safeActiveIndex >= 0 ? `${listboxId}-opt-${safeActiveIndex}` : undefined;

  function choose(city: CityRecord) {
    onSelect({
      lat: city.lat,
      lon: city.lon,
      label: `${city.name}, ${city.country}`,
    });
  }

  return (
    <div className={styles.pickerRow}>
      <div className={styles.comboboxWrap}>
        <label className="sr-only" htmlFor={`${listboxId}-input`}>
          Search city
        </label>
        <input
          ref={inputRef}
          id={`${listboxId}-input`}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && matches.length > 0}
          aria-controls={listboxId}
          aria-activedescendant={open ? activeOptionId : undefined}
          className={styles.input}
          placeholder={cities ? "Search 1,000 cities (e.g. Denver, Tokyo, Oslo)…" : "Loading city list…"}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              if (matches.length > 0) {
                setActiveIndex((i) => (i + 1) % matches.length);
              }
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              if (matches.length > 0) {
                setActiveIndex((i) => (i - 1 + matches.length) % matches.length);
              }
            } else if (e.key === "Enter") {
              if (safeActiveIndex >= 0 && matches[safeActiveIndex]) {
                e.preventDefault();
                choose(matches[safeActiveIndex]);
              }
            } else if (e.key === "Escape") {
              e.preventDefault();
              onCancel();
            }
          }}
        />
        {open && cities && (
          <ul id={listboxId} role="listbox" className={styles.listbox} aria-label="Cities">
            {matches.length === 0 ? (
              <li className={styles.noMatch} role="presentation">
                No matching city in the bundled list. Try manual coordinates instead.
              </li>
            ) : (
              matches.map((city, idx) => {
                const label = `${city.name}, ${city.country}`;
                const selected = idx === safeActiveIndex;
                return (
                  <li
                    key={`${city.name}-${city.country}-${city.lat}-${city.lon}`}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={selected}
                    className={selected ? `${styles.option} ${styles.optionActive}` : styles.option}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(city);
                    }}
                    onMouseEnter={() => setActiveIndex(idx)}
                  >
                    <span>{label}</span>
                    <span className={styles.optionCoords}>
                      {Math.abs(city.lat).toFixed(2)}° {city.lat < 0 ? "S" : "N"},{" "}
                      {Math.abs(city.lon).toFixed(2)}° {city.lon < 0 ? "W" : "E"}
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
      <button type="button" className={styles.secondaryButton} onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
