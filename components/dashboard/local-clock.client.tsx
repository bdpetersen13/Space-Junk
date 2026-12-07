"use client";

import { use, useEffect, useMemo, useState } from "react";
import { browser } from "react-dom";

export function LocalClock({ initialTime }: { initialTime: string }) {
  use(browser());

  const [time, setTime] = useState(initialTime);
  const formatter = useMemo(() => new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  }), []);

  useEffect(() => {
    const timer = window.setInterval(() => setTime(new Date().toISOString()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <p className="local-clock">
      <span>Local</span>
      <time dateTime={time} title={formatter.resolvedOptions().timeZone}>
        {formatter.format(new Date(time))}
      </time>
    </p>
  );
}
