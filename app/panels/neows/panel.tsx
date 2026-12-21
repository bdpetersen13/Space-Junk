import Image from "next/image";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import type { PanelError } from "@/lib/panel-result";
import { ApproachPreview } from "./approach-preview.client";
import { retryNeo } from "./actions";
import { getNeoDateBand } from "@/lib/sources/neows/dates";
import { getNeoApproaches, type CloseApproach } from "./data";
import styles from "./neows.module.css";

const frame = { id: "neows", title: "Near-Earth Objects", expandedHref: "/panels/neows" };
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const resetTime = new Intl.DateTimeFormat("en-GB", {
  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
  timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});
const fullNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 20 });
const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

function DateBand({ start, end }: ReturnType<typeof getNeoDateBand>) {
  return (
    <span className={styles.dateBand}>
      <time dateTime={start}>{shortDate.format(new Date(start))}</time>
      {"–"}
      <time dateTime={end}>{shortDate.format(new Date(end))}</time>
      {" UTC"}
    </span>
  );
}

function NeoRetry() {
  return <form action={retryNeo}><RetryButton /></form>;
}

function NeoNotice({ band, view, rateLimit }: {
  band: ReturnType<typeof getNeoDateBand>;
  view: PanelView;
  rateLimit?: Extract<PanelError, { kind: "rate_limit" }>;
}) {
  const Heading = view === "expanded" ? "h2" : "h3";
  const retryAt = rateLimit?.retryAt !== undefined ? new Date(rateLimit.retryAt) : undefined;
  return (
    <div
      className={view === "expanded" ? `${styles.notice} ${styles.expandedNotice}` : styles.notice}
      data-error-kind={rateLimit?.kind}
    >
      <div className={styles.noticeMessage} role={rateLimit ? "alert" : "status"}>
        <Image
          className={styles.noticeIcon}
          src={rateLimit ? "/assets/neows-icons/rate-limit.png" : "/assets/neows-icons/all-clear.png"}
          width={200}
          height={200}
          alt=""
          unoptimized
        />
        {rateLimit ? (
          <div>
            <Heading>Data paused</Heading>
            <p className={styles.warning}>Rate limit reached</p>
            {retryAt ? (
              <p>Resets at <time dateTime={retryAt.toISOString()}>{resetTime.format(retryAt)}</time></p>
            ) : <p>Reset time unavailable</p>}
          </div>
        ) : (
          <div>
            <Heading>Empty sky</Heading>
            <p>The sky is clear for this date range.</p>
            <p className={styles.emptyMetadata}>
              <span className={styles.live}>Live</span>
              <DateBand {...band} />
            </p>
          </div>
        )}
      </div>
      {rateLimit && <NeoRetry />}
    </div>
  );
}

function ApproachTable({ approaches, view }: { approaches: CloseApproach[]; view: PanelView }) {
  const expanded = view === "expanded";
  const maxDiameter = approaches.reduce((max, approach) => Math.max(max, approach.diameterMax), 0) || 1;
  const columns = (
    <tr>
      <th scope="col">Object</th>
      {expanded && <th scope="col">Approach (UTC)</th>}
      <th scope="col" className={styles.number}>Miss distance</th>
      <th scope="col" className={styles.number}>
        {expanded ? "Estimated diameter" : "Diameter"}
        {!expanded && <span className="sr-only"> relative to the largest object in this date range</span>}
      </th>
      {expanded && <th scope="col" className={styles.number}>Velocity</th>}
      <th scope="col" className={styles.hazard}>Hazard<span className="sr-only"> (potential)</span></th>
    </tr>
  );
  const rows = approaches.map(({ name, date, missDistance, diameterMin, diameterMax, velocity, hazardous }, index) => {
    const diameter = `${fullNumber.format(diameterMin)}–${fullNumber.format(diameterMax)} km`;
    const approachDate = new Date(date);
    return (
      <tr key={`${date}-${name}-${index}`}>
        <th scope="row">
          {expanded ? name : <span className={styles.compactName} title={name}>{name}</span>}
          {!expanded && <time className={styles.rowDate} dateTime={date}>{shortDate.format(approachDate)}</time>}
        </th>
        {expanded && (
          <td><time dateTime={date}>{fullDate.format(approachDate)}</time></td>
        )}
        <td className={styles.number}>
          {expanded && <span className={styles.mobileLabel} aria-hidden="true">Miss distance</span>}
          {expanded ? fullNumber.format(missDistance) : compactNumber.format(missDistance)} km
        </td>
        <td className={styles.number}>
          {expanded ? (
            <>
              <span className={styles.mobileLabel} aria-hidden="true">Estimated diameter</span>
              {diameter}
            </>
          ) : (
            <meter
              aria-label={`Estimated diameter ${diameter}`}
              title={`Estimated diameter ${diameter}`}
              min={0}
              max={maxDiameter}
              value={diameterMax}
            />
          )}
        </td>
        {expanded && (
          <td className={styles.number}>
            <span className={styles.mobileLabel} aria-hidden="true">Velocity</span>
            {fullNumber.format(velocity)} km/h
          </td>
        )}
        <td className={styles.hazard}>
          {expanded && <span className={styles.mobileLabel} aria-hidden="true">Potential hazard</span>}
          <span className={hazardous ? styles.warning : undefined}>{hazardous ? "Yes" : "No"}</span>
        </td>
      </tr>
    );
  });
  if (!expanded) return <ApproachPreview columns={columns} rows={rows} expandedHref={frame.expandedHref} />;

  return (
    <table className={styles.expandedTable} aria-label="Upcoming close approaches">
      <thead>{columns}</thead>
      <tbody>{rows}</tbody>
    </table>
  );
}

export function NeoLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading} role="status">
        <span className="sr-only">Loading near-Earth approaches</span>
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function NeoPanel({ today, view = "dashboard" }: { today: string; view?: PanelView }) {
  const band = getNeoDateBand(today);
  const result = await getNeoApproaches(band);
  return (
    <PanelFrame {...frame} state={result.status} view={view}>
      {result.status === "ready" ? (
        <div className={styles.ready}>
          <p className={styles.summary}>
            <span>{result.data.length} {result.data.length === 1 ? "approach" : "approaches"}</span>
            <DateBand {...band} />
          </p>
          <ApproachTable approaches={result.data} view={view} />
        </div>
      ) : result.status === "empty" || result.kind === "rate_limit" ? (
        <NeoNotice band={band} view={view} rateLimit={result.status === "error" ? result : undefined} />
      ) : (
        <div className={styles.failure}>
          <PanelState state="error" headingLevel={view === "expanded" ? 2 : 3} title="NeoWs unavailable" error={result}>
            <NeoRetry />
          </PanelState>
        </div>
      )}
    </PanelFrame>
  );
}
