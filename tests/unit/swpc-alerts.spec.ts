import { expect, test } from "@playwright/test";
import { parseAlerts, recentAlerts } from "@/lib/sources/swpc/alerts";

function alert(issue_datetime: string, code: string, headline: string) {
  return {
    issue_datetime,
    product_id: "A20F",
    message: `Space Weather Message Code: ${code}\r\nSerial Number: 1143\r\n\r\n${headline}\n  Comment:  Some detail.\n`,
  };
}

test("selects NOAA's first matching headline and keeps the full message verbatim", () => {
  const warning = alert("2026-12-19 08:30:23.123", "WARK04", "WARNING: Example\nALERT: Later line");
  const watch = alert("2026-12-20 13:20:12.456", "WATA20", "WATCH: Geomagnetic storm expected");
  expect(parseAlerts([warning, watch])).toEqual([
    { productId: "A20F", issuedAt: Date.parse("2026-12-20T13:20:12.456Z"), code: "WATA20",
      type: "Watch", headline: "WATCH: Geomagnetic storm expected", message: watch.message },
    { productId: "A20F", issuedAt: Date.parse("2026-12-19T08:30:23.123Z"), code: "WARK04",
      type: "Warning", headline: "WARNING: Example", message: warning.message },
  ]);
});

test("retains cancellation and continuation messages inside the seven-day window", () => {
  const now = new Date("2026-12-21T10:00:00Z");
  const rows = parseAlerts([
    alert("2026-12-13 23:00:00", "WATA20", "WATCH: Outside window"),
    alert("2026-12-20 13:00:00", "WATA20", "CANCEL WATCH: Example"),
    alert("2026-12-14 10:00:00", "ALTEF3", "CONTINUED ALERT: Example"),
    alert("2026-12-22 10:00:00", "WATA20", "WATCH: Future"),
  ]);
  expect(recentAlerts(rows!, now).map(({ headline }) => headline)).toEqual([
    "CANCEL WATCH: Example", "CONTINUED ALERT: Example",
  ]);
  expect(parseAlerts([])).toEqual([]);
  expect(parseAlerts([{ issue_datetime: now, message: "No header" }])).toBeNull();
});
