import { kpBlockMs, type ForecastKp } from "@/lib/sources/swpc/kp";
import styles from "./kp-forecast-strip.module.css";

const hour = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", hourCycle: "h23" });
const day = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

export function kpWindow(at: number) {
  const end = hour.format(at + kpBlockMs);
  return `${hour.format(at)}–${end === "00" ? "24" : end}`;
}

export function KpForecastStrip({ forecast, now }: { forecast: ForecastKp[]; now: number }) {
  const first = Math.floor(now / kpBlockMs) * kpBlockMs;
  const readings = new Map(forecast.map((value) => [value.at, value]));
  const times = Array.from({ length: 24 }, (_, index) => first + index * kpBlockMs);
  const shown = times.flatMap((at) => readings.get(at) ?? []);
  const max = shown.reduce<ForecastKp | undefined>((best, value) => !best || value.kp > best.kp ? value : best, undefined);
  return (
    <section className={styles.forecast} aria-label="Three-day Kp forecast">
      <h3>Kp forecast</h3>
      <ol className={styles.bars}>
        {times.map((at) => {
          const reading = readings.get(at);
          const window = `${day.format(at)} ${kpWindow(at)} UTC`;
          const detail = reading ? `${window} · Kp ${reading.kp}${reading.scale ? ` · ${reading.scale}` : ""} · ${reading.kind}` : `${window} · No forecast`;
          return (
            <li key={at} title={detail} data-forecast-kind={reading?.kind ?? "missing"}>
              <span className="sr-only">{detail}</span>
              {reading && <span aria-hidden="true" className={styles.bar} style={{ height: `${Math.max(reading.kp / 9 * 100, 5)}%` }} />}
              {reading?.scale && <span aria-hidden="true" className={styles.level}>{reading.scale}</span>}
            </li>
          );
        })}
      </ol>
      <p>{max ? `Highest expected: Kp ${max.kp.toFixed(2)}${max.scale ? ` (${max.scale})` : ""} · ${day.format(max.at)} ${kpWindow(max.at)} UTC` : "No Kp forecast blocks in this window."}</p>
    </section>
  );
}
