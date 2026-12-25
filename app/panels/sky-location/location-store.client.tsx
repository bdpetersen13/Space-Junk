"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  parseStoredLocation,
  roundCoordinate,
  serializeStoredLocation,
  SKY_LOCATION_STORAGE_KEY,
  type SkyLocation,
} from "@/lib/sources/sky/location";

export type LocationInputMode = "idle" | "city" | "coords";

type GeoFeedback = {
  kind: "denied" | "timeout" | "unavailable";
  message: string;
} | null;

type SkyLocationContextValue = {
  location: SkyLocation | null;
  remember: boolean;
  hydrated: boolean;
  inputMode: LocationInputMode;
  geoBusy: boolean;
  geoFeedback: GeoFeedback;
  setInputMode: (mode: LocationInputMode) => void;
  setLocation: (next: SkyLocation) => void;
  setRemember: (next: boolean) => void;
  forgetLocation: () => void;
  requestGeolocation: () => void;
};

const SkyLocationContext = createContext<SkyLocationContextValue | null>(null);
const CHANGE_EVENT = "spacejunk:sky-location";

function notifyRememberedChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

function subscribeRemembered(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readRemembered(): string | null {
  try {
    return window.localStorage.getItem(SKY_LOCATION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribeNever() {
  return () => {};
}

function writeRemembered(location: SkyLocation | null, remember: boolean) {
  try {
    if (remember && location) {
      window.localStorage.setItem(SKY_LOCATION_STORAGE_KEY, serializeStoredLocation(location));
    } else {
      window.localStorage.removeItem(SKY_LOCATION_STORAGE_KEY);
    }
    notifyRememberedChange();
  } catch {
    // Ignore storage quota/access errors.
  }
}

export function SkyLocationProvider({ children }: { children: ReactNode }) {
  const saved = useRememberedSkyLocation();
  // Undefined means the viewer hasn't chosen anything yet, so the saved value applies.
  const [chosenLocation, setLocationState] = useState<SkyLocation | null | undefined>(undefined);
  const [chosenRemember, setRememberState] = useState<boolean | undefined>(undefined);
  const location = chosenLocation === undefined ? saved : chosenLocation;
  const remember = chosenRemember ?? saved !== null;
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [inputMode, setInputMode] = useState<LocationInputMode>("idle");
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoFeedback, setGeoFeedback] = useState<GeoFeedback>(null);

  const setLocation = useCallback(
    (next: SkyLocation) => {
      const normalized: SkyLocation = {
        lat: roundCoordinate(next.lat),
        lon: roundCoordinate(next.lon),
        ...(next.label?.trim() ? { label: next.label.trim() } : {}),
      };
      setLocationState(normalized);
      setGeoFeedback(null);
      setInputMode("idle");
      writeRemembered(normalized, remember);
    },
    [remember],
  );

  const setRemember = useCallback(
    (next: boolean) => {
      // Keep the current location for this visit when its saved copy is removed.
      setLocationState(location);
      setRememberState(next);
      writeRemembered(location, next);
    },
    [location],
  );

  const forgetLocation = useCallback(() => {
    setLocationState(null);
    setRememberState(false);
    setGeoFeedback(null);
    setInputMode("idle");
    writeRemembered(null, false);
  }, []);

  const requestGeolocation = useCallback(() => {
    setGeoFeedback(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoFeedback({
        kind: "unavailable",
        message: "Couldn't get your location on this device. Pick a city or enter coordinates instead.",
      });
      return;
    }

    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoBusy(false);
        const normalized: SkyLocation = {
          lat: roundCoordinate(pos.coords.latitude),
          lon: roundCoordinate(pos.coords.longitude),
        };
        setLocationState(normalized);
        setInputMode("idle");
        writeRemembered(normalized, remember);
      },
      (err) => {
        setGeoBusy(false);
        if (err.code === 1) {
          setGeoFeedback({
            kind: "denied",
            message: "Location permission was denied. Pick a city or enter coordinates instead.",
          });
        } else if (err.code === 3) {
          setGeoFeedback({
            kind: "timeout",
            message: "Couldn't get your location (timed out). Try again, or pick a city.",
          });
        } else {
          setGeoFeedback({
            kind: "unavailable",
            message: "Couldn't get your location. Try again, or pick a city.",
          });
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10_000,
        maximumAge: 600_000,
      },
    );
  }, [remember]);

  return (
    <SkyLocationContext
      value={{
        location,
        remember,
        hydrated,
        inputMode,
        geoBusy,
        geoFeedback,
        setInputMode,
        setLocation,
        setRemember,
        forgetLocation,
        requestGeolocation,
      }}
    >
      {children}
    </SkyLocationContext>
  );
}

export function useSkyLocation() {
  const ctx = useContext(SkyLocationContext);
  if (!ctx) {
    throw new Error("useSkyLocation must be used within SkyLocationProvider");
  }
  return ctx;
}

export function useRememberedSkyLocation(): SkyLocation | null {
  const raw = useSyncExternalStore(subscribeRemembered, readRemembered, () => null);
  return useMemo(() => parseStoredLocation(raw), [raw]);
}
