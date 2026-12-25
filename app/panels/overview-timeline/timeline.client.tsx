"use client";

import { useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import {
  categoryForTimelineKind,
  timelineWindow,
  type TimelineCategory,
  type TimelineItem,
  type TimelineKind,
  type TimelinePrecision,
} from "@/lib/sources/timeline/types";
import styles from "./overview-timeline.module.css";

const LEGEND_FILTERS: ReadonlyArray<{ id: TimelineCategory; label: string }> = [
  { id: "launches", label: "Launches" },
  { id: "events", label: "Events" },
  { id: "approaches", label: "Close approaches" },
  { id: "space-weather", label: "Space weather" },
  { id: "earth", label: "Earth" },
  { id: "sky", label: "Sky" },
];

const utcDayTick = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const utcMinuteFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

const utcHourFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

const utcMonthFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function subscribeNever() {
  return () => {};
}

function formatTimelineTimestamp(
  iso: string,
  precision: TimelinePrecision,
  useLocal: boolean,
): string {
  const date = new Date(iso);
  if (!useLocal) {
    switch (precision) {
      case "minute":
        return `${utcMinuteFmt.format(date)} UTC`;
      case "hour":
        return `~${utcHourFmt.format(date)}:00 UTC`;
      case "day":
        return utcDayTick.format(date);
      case "month":
        return utcMonthFmt.format(date);
    }
  }

  switch (precision) {
    case "minute":
      return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      }).format(date);
    case "hour":
      return `~${new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        timeZoneName: "short",
      }).format(date)}`;
    case "day":
      return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
      }).format(date);
    case "month":
      return new Intl.DateTimeFormat(undefined, {
        month: "short",
        year: "numeric",
      }).format(date);
  }
}

function dayKeyForDate(ms: number, useLocal: boolean): string {
  const date = new Date(ms);
  if (!useLocal) return date.toISOString().slice(0, 10);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function formatDayHeading(ms: number, useLocal: boolean): string {
  const date = new Date(ms);
  if (!useLocal) return utcDayTick.format(date);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);
}

function TimelineGlyph({ kind }: { kind: TimelineKind }) {
  return (
    <svg
      className={styles.glyph}
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === "launch" && (
        <path d="M8 2c2.4 1.8 3.5 4.4 3.5 7.5L9.5 11.5h-3L4.5 9.5C4.5 6.4 5.6 3.8 8 2ZM6.5 11.5 5.5 14M9.5 11.5l1 2.5" />
      )}
      {kind === "event" && (
        <path d="M3 4.5h10v8.5H3V4.5ZM5.5 2.5v2M10.5 2.5v2M3 7.5h10" />
      )}
      {kind === "approach" && (
        <path d="M2.5 11.5 12.5 3.5M10 3.5h2.5V6M5.5 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
      )}
      {kind === "conjunction" && (
        <path d="M2.5 4.5c3.5 2 7.5 5 11 7M13.5 4.5c-3.5 2-7.5 5-11 7" />
      )}
      {kind === "space-weather" && (
        <path d="M8 2v2M8 12v2M2 8h2M12 8h2M4 4l1.4 1.4M10.6 10.6 12 12M12 4l-1.4 1.4M5.4 10.6 4 12M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z" />
      )}
      {kind === "quake" && (
        <path d="M1.5 8h3l1.5-4 2.5 8 2-5.5 1.5 1.5h2.5" />
      )}
      {kind === "disaster" && (
        <path d="M8 2.25 14.25 13.5H1.75L8 2.25ZM8 6.25v3.5m0 1.75v.25" />
      )}
      {kind === "moon" && (
        <path d="M10.5 2.8A5.5 5.5 0 1 0 13.2 11 4.5 4.5 0 0 1 10.5 2.8Z" />
      )}
      {kind === "meteor" && (
        <path d="M13.5 2.5 7 9M11 2.5 8.5 5M13.5 5 11 7.5M5.5 10.5a2 2 0 1 0 0 3 2 2 0 0 0 0-3Z" />
      )}
      {kind === "eclipse" && (
        <>
          <circle cx="7" cy="8" r="4.5" />
          <path d="M9.5 4.2a4.5 4.5 0 0 1 0 7.6" />
        </>
      )}
    </svg>
  );
}

function buildDayTicks(nowMs: number, useLocal: boolean): Array<{ key: string; label: string; leftPct: number }> {
  const { startMs, endMs } = timelineWindow(nowMs);
  const spanMs = endMs - startMs;
  const ticks: Array<{ key: string; label: string; leftPct: number }> = [];

  const cursor = new Date(startMs);
  if (useLocal) {
    cursor.setHours(0, 0, 0, 0);
  } else {
    cursor.setUTCHours(0, 0, 0, 0);
  }
  if (cursor.getTime() < startMs) {
    if (useLocal) cursor.setDate(cursor.getDate() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  while (cursor.getTime() <= endMs) {
    const tMs = cursor.getTime();
    ticks.push({
      key: dayKeyForDate(tMs, useLocal),
      label: formatDayHeading(tMs, useLocal),
      leftPct: ((tMs - startMs) / spanMs) * 100,
    });
    if (useLocal) cursor.setDate(cursor.getDate() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return ticks;
}

export function OverviewTimelineTrack({
  items,
  nowMs,
  unavailableSources,
}: {
  items: readonly TimelineItem[];
  nowMs: number;
  unavailableSources: readonly string[];
}) {
  const [selectedCategories, setSelectedCategories] = useState<ReadonlySet<TimelineCategory>>(
    () => new Set(),
  );
  // UTC on the server and during hydration, then the viewer's time zone.
  const useLocalTime = useSyncExternalStore(subscribeNever, () => true, () => false);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  function toggleCategory(category: TimelineCategory) {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }

  const filteredItems =
    selectedCategories.size === 0
      ? items
      : items.filter((item) => selectedCategories.has(categoryForTimelineKind(item.kind)));

  // Group filtered items into chronological day buckets, tracking where "Now" falls.
  type DayBucket = {
    dayKey: string;
    dayLabel: string;
    entries: Array<{ item: TimelineItem; flatIndex: number; isPast: boolean }>;
  };

  const buckets: DayBucket[] = [];
  let flatIndex = 0;
  let firstFutureFlatIndex = -1;

  for (const item of filteredItems) {
    const atMs = Date.parse(item.at);
    const isPast = atMs < nowMs;
    if (!isPast && firstFutureFlatIndex === -1) {
      firstFutureFlatIndex = flatIndex;
    }
    const dayKey = dayKeyForDate(atMs, useLocalTime);
    let bucket = buckets[buckets.length - 1];
    if (!bucket || bucket.dayKey !== dayKey) {
      bucket = {
        dayKey,
        dayLabel: formatDayHeading(atMs, useLocalTime),
        entries: [],
      };
      buckets.push(bucket);
    }
    bucket.entries.push({ item, flatIndex, isPast });
    flatIndex++;
  }

  const allPast = filteredItems.length > 0 && firstFutureFlatIndex === -1;

  function handleTrackKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const links = itemRefs.current.slice(0, filteredItems.length).filter(Boolean);
    if (links.length === 0) return;

    const active = document.activeElement;
    const currentIdx = links.findIndex((el) => el === active);
    if (currentIdx === -1) return;

    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const nextIdx = Math.max(0, Math.min(links.length - 1, currentIdx + delta));
    links[nextIdx]?.focus();
  }

  const { startMs, endMs } = timelineWindow(nowMs);
  const nowPct = ((nowMs - startMs) / (endMs - startMs)) * 100;
  const dayTicks = buildDayTicks(nowMs, useLocalTime);

  return (
    <div className={styles.body}>
      <div className={styles.controlsRow}>
        <div className={styles.legend} role="group" aria-label="Filter timeline by event type">
          <button
            type="button"
            className={styles.chip}
            aria-pressed={selectedCategories.size === 0}
            onClick={() => setSelectedCategories(new Set())}
          >
            All
          </button>
          {LEGEND_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className={styles.chip}
              aria-pressed={selectedCategories.has(filter.id)}
              onClick={() => toggleCategory(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop 8-day axis ruler with day ticks and cyan Now marker */}
      <div className={styles.axis} aria-hidden="true">
        <div className={styles.axisLine} />
        {dayTicks.map((tick) => (
          <span
            key={tick.key}
            className={styles.axisTick}
            style={{ left: `${tick.leftPct.toFixed(2)}%` }}
          >
            {tick.label}
          </span>
        ))}
        <span
          className={styles.axisNow}
          style={{ left: `${nowPct.toFixed(2)}%` }}
        >
          Now
        </span>
      </div>

      {filteredItems.length === 0 ? (
        <p className={styles.emptyMessage} role="status">
          {items.length === 0
            ? "Nothing scheduled in the next 7 days"
            : "No events in the selected filter."}
        </p>
      ) : (
        <div
          className={styles.trackViewport}
          onKeyDown={handleTrackKeyDown}
        >
          <div className={styles.dayGroups}>
            {buckets.map((bucket) => (
              <section
                key={bucket.dayKey}
                className={styles.dayGroup}
                aria-label={bucket.dayLabel}
              >
                <h3 className={styles.dayHeading}>{bucket.dayLabel}</h3>
                <ul className={styles.dayItems}>
                  {bucket.entries.map(({ item, flatIndex: idx, isPast }) => (
                    <li key={item.id} className={styles.entryWrap}>
                      {idx === firstFutureFlatIndex && (
                        <div
                          className={styles.nowMarker}
                          data-timeline-now="true"
                          aria-label="Current time: Now"
                        >
                          <span className={styles.nowLabel}>Now</span>
                        </div>
                      )}
                      <PanelViewLink
                        href={item.href}
                        className={styles.itemCard}
                        data-timeline-item={item.id}
                        data-timeline-kind={item.kind}
                        data-timeline-tense={isPast ? "past" : "future"}
                      >
                        <span
                          ref={(node) => {
                            itemRefs.current[idx] = node?.closest("a") ?? null;
                          }}
                          className={styles.itemTop}
                        >
                          <TimelineGlyph kind={item.kind} />
                          <time className={styles.itemTime} dateTime={item.at}>
                            {formatTimelineTimestamp(item.at, item.precision, useLocalTime)}
                          </time>
                        </span>
                        <span className={styles.itemTitle}>{item.title}</span>
                        {item.detail && (
                          <span className={styles.itemDetail}>{item.detail}</span>
                        )}
                        <span className={styles.itemSource}>{item.source}</span>
                      </PanelViewLink>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {allPast && (
              <div
                className={styles.nowMarker}
                data-timeline-now="true"
                aria-label="Current time: Now"
              >
                <span className={styles.nowLabel}>Now</span>
              </div>
            )}
          </div>
        </div>
      )}

      {unavailableSources.length > 0 && (
        <p className={styles.unavailableNote} data-timeline-unavailable="true">
          Some sources unavailable: {unavailableSources.join(", ")}
        </p>
      )}
    </div>
  );
}
