"use client";

import { useMemo, useState } from "react";
import { useSkyLocation } from "@/app/panels/sky-location/location-store.client";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { MoonPhaseGlyph, SkyGlyph } from "@/components/sky/sky-glyph";
import { computeSkyCalendar } from "@/lib/sources/sky/calendar";
import styles from "./sky-calendar.module.css";

const localDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

const utcTooltipFormatter = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
  timeZoneName: "short",
});

export function SkyCalendarClient({ view = "dashboard" }: { view?: PanelView }) {
  const expanded = view === "expanded";
  const { location } = useSkyLocation();
  const [anchorDate] = useState(() => new Date());

  const calendar = useMemo(
    () => computeSkyCalendar(anchorDate, location, 60),
    [anchorDate, location],
  );

  const visibleEvents = expanded ? calendar.events : calendar.events.slice(0, 8);

  const frame = {
    id: "sky-calendar",
    title: "Sky calendar",
    label: "Next 60 days",
    expandedHref: "/panels/sky-calendar?from=sky",
  };

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        {calendar.showerCalendarNeedsUpdateForYear !== null && (
          <p className={styles.staleWarning} role="status">
            Shower calendar needs updating for {calendar.showerCalendarNeedsUpdateForYear}
          </p>
        )}

        <ul className={styles.list} aria-label="Upcoming astronomical events in the next 60 days">
          {visibleEvents.map((event) => (
            <li key={event.id} className={styles.item}>
              <span className={styles.iconCol}>
                {event.kind === "moon" ? (
                  <MoonPhaseGlyph phaseAngleDeg={event.phaseAngleDeg} />
                ) : event.kind === "meteor" ? (
                  <SkyGlyph name="meteor" />
                ) : (
                  <SkyGlyph name="eclipse" />
                )}
              </span>
              <div>
                <div className={styles.itemHeader}>
                  <span className={styles.itemTitle}>{event.title}</span>
                  <time
                    className={styles.itemDate}
                    dateTime={new Date(event.timeMs).toISOString()}
                    title={`UTC: ${utcTooltipFormatter.format(event.timeMs)}`}
                  >
                    {localDateFormatter.format(event.timeMs)}
                  </time>
                </div>
                <p className={styles.itemNote}>{event.note}</p>
              </div>
            </li>
          ))}
        </ul>

        {!location && (
          <p className={styles.locationHint}>
            Set your location to include locally visible lunar and solar eclipses.
          </p>
        )}
      </div>
    </PanelFrame>
  );
}
