"use client";

import { useState, type FormEvent } from "react";
import { ObjectDrawer } from "@/components/console/object-drawer.client";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { SkyGlyph } from "@/components/sky/sky-glyph";
import { formatLocationDisplay, validateCoordinates } from "@/lib/sources/sky/location";
import { CityCombobox } from "./city-combobox.client";
import { useSkyLocation } from "./location-store.client";
import styles from "./sky-location.module.css";

export function LocationBar({ view = "dashboard" }: { view?: PanelView }) {
  const {
    location,
    remember,
    inputMode,
    geoBusy,
    geoFeedback,
    setInputMode,
    setLocation,
    setRemember,
    forgetLocation,
    requestGeolocation,
  } = useSkyLocation();

  const [latDraft, setLatDraft] = useState("");
  const [lonDraft, setLonDraft] = useState("");
  const [latError, setLatError] = useState<string | undefined>();
  const [lonError, setLonError] = useState<string | undefined>();
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  function openCoordinateEntry() {
    setLatDraft(location ? String(location.lat) : "");
    setLonDraft(location ? String(location.lon) : "");
    setLatError(undefined);
    setLonError(undefined);
    setInputMode("coords");
  }

  function handleApplyCoords(e: FormEvent) {
    e.preventDefault();
    const res = validateCoordinates(latDraft, lonDraft);
    if (!res.ok) {
      setLatError(res.latError);
      setLonError(res.lonError);
      return;
    }
    setLatError(undefined);
    setLonError(undefined);
    setLocation(res.location);
  }

  const showActionButtons = !location || inputMode !== "idle";

  return (
    <PanelFrame
      id="sky-location"
      title="Your sky location"
      label="Your location stays in this browser"
      state={location ? "ready" : "empty"}
      view={view}
    >
      <div className={styles.body}>
        <div className={styles.topBar}>
          {location && inputMode === "idle" ? (
            <div className={styles.activeLocation}>
              <SkyGlyph name="location" className={styles.glyph} />
              <span>Showing the sky for {formatLocationDisplay(location)}</span>
              <button
                type="button"
                className={styles.inlineLinkButton}
                onClick={() => setInputMode("city")}
              >
                Change
              </button>
              <button
                type="button"
                className={styles.inlineLinkButton}
                onClick={forgetLocation}
              >
                Forget
              </button>
            </div>
          ) : null}

          {showActionButtons && (
            <div className={styles.buttonGroup}>
              <button
                type="button"
                className={styles.primaryButton}
                disabled={geoBusy}
                onClick={requestGeolocation}
              >
                <SkyGlyph name="location" />
                <span>{geoBusy ? "Locating…" : "Use my location"}</span>
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                aria-pressed={inputMode === "city"}
                onClick={() => setInputMode(inputMode === "city" ? "idle" : "city")}
              >
                Pick a city
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                aria-pressed={inputMode === "coords"}
                onClick={() => (inputMode === "coords" ? setInputMode("idle") : openCoordinateEntry())}
              >
                Enter coordinates
              </button>
            </div>
          )}
        </div>

        {inputMode === "city" && (
          <CityCombobox
            onSelect={(loc) => setLocation(loc)}
            onCancel={() => setInputMode("idle")}
          />
        )}

        {inputMode === "coords" && (
          <form className={styles.coordsForm} onSubmit={handleApplyCoords} noValidate>
            <div className={styles.coordField}>
              <label htmlFor="sky-lat-input">Latitude</label>
              <input
                id="sky-lat-input"
                type="text"
                inputMode="decimal"
                className={styles.input}
                placeholder="39.74 (−90 to 90)"
                value={latDraft}
                onChange={(e) => setLatDraft(e.target.value)}
                aria-invalid={latError ? true : undefined}
              />
              {latError && <span className={styles.fieldError}>{latError}</span>}
            </div>
            <div className={styles.coordField}>
              <label htmlFor="sky-lon-input">Longitude</label>
              <input
                id="sky-lon-input"
                type="text"
                inputMode="decimal"
                className={styles.input}
                placeholder="-104.99 (−180 to 180)"
                value={lonDraft}
                onChange={(e) => setLonDraft(e.target.value)}
                aria-invalid={lonError ? true : undefined}
              />
              {lonError && <span className={styles.fieldError}>{lonError}</span>}
            </div>
            <div className={styles.buttonGroup} style={{ marginTop: "20px" }}>
              <button type="submit" className={styles.primaryButton}>
                Apply coordinates
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setInputMode("idle")}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {geoFeedback && (
          <p className={styles.feedback} role="status">
            {geoFeedback.message}
          </p>
        )}

        <div className={styles.privacyRow}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            <span>Remember on this device</span>
          </label>
          <div className={styles.promiseGroup}>
            <span>Your location stays in this browser.</span>
            <button
              type="button"
              className={styles.inlineLinkButton}
              onClick={() => setPrivacyModalOpen(true)}
            >
              How we handle location
            </button>
          </div>
        </div>
      </div>

      {privacyModalOpen && (
        <ObjectDrawer
          title="How we handle location"
          onClose={() => setPrivacyModalOpen(false)}
        >
          <p className={styles.modalCopy}>
            Your location is used only inside this browser to calculate sky events. It is never sent to
            Space Junk&apos;s servers or anyone else. If you choose &apos;Remember on this device&apos;, it is
            saved in this browser&apos;s local storage; &apos;Forget&apos; deletes it.
          </p>
        </ObjectDrawer>
      )}
    </PanelFrame>
  );
}
