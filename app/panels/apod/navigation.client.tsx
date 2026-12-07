"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { adjacentApodDate, firstApodDate } from "./dates";

export function ApodNavigation({ date, today }: { date: string; today: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const atStart = date <= firstApodDate;
  const atToday = date >= today;
  const boundary = atStart ? "start" : atToday ? "today" : undefined;

  function navigate(direction: -1 | 1) {
    if (isPending || (direction === -1 ? atStart : atToday)) return;
    const query = new URLSearchParams(searchParams.toString());
    query.set("apod", adjacentApodDate(date, direction));
    startTransition(() => router.push(`${pathname}?${query}`, { scroll: false }));
  }

  return (
    <nav
      className="apod-navigation"
      aria-label="APOD dates"
      aria-busy={isPending || undefined}
      data-boundary={boundary}
    >
      <button
        className="apod-chevron"
        type="button"
        aria-label="Previous day"
        aria-describedby={atStart ? "apod-date-boundary" : undefined}
        title={atStart ? "First APOD · June 16, 1995" : "Previous day"}
        disabled={atStart || isPending}
        onClick={() => navigate(-1)}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m10 3-5 5 5 5" />
        </svg>
      </button>
      <div className="apod-navigation-date">
        <time dateTime={date}>{date}</time>
        {boundary && (
          <span id="apod-date-boundary" className="apod-date-boundary">
            {atStart ? "Start of archive" : "Today · UTC"}
          </span>
        )}
        <span className="sr-only" role="status">{isPending ? "Loading APOD" : ""}</span>
      </div>
      <button
        className="apod-chevron"
        type="button"
        aria-label="Next day"
        aria-describedby={atToday ? "apod-date-boundary" : undefined}
        title={atToday ? "Current day · UTC" : "Next day"}
        disabled={atToday || isPending}
        onClick={() => navigate(1)}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m6 3 5 5-5 5" />
        </svg>
      </button>
    </nav>
  );
}
