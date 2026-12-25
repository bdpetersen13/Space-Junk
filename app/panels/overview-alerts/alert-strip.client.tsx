"use client";

import { useState } from "react";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import type { QualifyingAlert } from "@/lib/sources/alerts/rules";
import styles from "./overview-alerts.module.css";

const MAX_VISIBLE_ALERTS = 3;

const utcTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

// Per-session in-memory collapse state (resets on full page reload; no Web Storage).
const sessionCollapsedAlertIds = new Set<string>();

function formatIssuedUtc(ms: number): string {
  return `${utcTime.format(ms)} UTC`;
}

function AlertGlyph({ kind }: { kind: QualifyingAlert["kind"] }) {
  const isWatch = kind === "watch";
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
      {isWatch ? (
        <path d="M6 3.5v9M10 3.5v9" />
      ) : (
        <path d="M8 2.25 14.25 13.5H1.75L8 2.25ZM8 6.25v3.5m0 1.75v.25" />
      )}
    </svg>
  );
}

export function AlertStrip({ alerts }: { alerts: readonly QualifyingAlert[] }) {
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(
    () => new Set(sessionCollapsedAlertIds),
  );
  const [showAll, setShowAll] = useState(false);

  if (alerts.length === 0) return null;

  const activeAlerts = alerts.filter((alert) => !collapsedIds.has(alert.id));
  const hiddenInSessionCount = alerts.length - activeAlerts.length;
  const visibleAlerts = showAll ? activeAlerts : activeAlerts.slice(0, MAX_VISIBLE_ALERTS);
  const overflowCount = Math.max(0, activeAlerts.length - MAX_VISIBLE_ALERTS);

  const dominantTone = (activeAlerts.length > 0 ? activeAlerts : alerts).some(
    (item) => item.tone === "error",
  )
    ? "error"
    : "warning";

  function collapseAlert(id: string) {
    sessionCollapsedAlertIds.add(id);
    setCollapsedIds(new Set(sessionCollapsedAlertIds));
  }

  function restoreCollapsedAlerts() {
    sessionCollapsedAlertIds.clear();
    setCollapsedIds(new Set());
  }

  return (
    <div
      className={styles.strip}
      data-panel="overview-alerts"
      data-state="ready"
      data-tone={dominantTone}
      role="status"
      aria-live="polite"
      aria-atomic="false"
      aria-relevant="additions"
      aria-label="Official agency alerts"
    >
      {visibleAlerts.length > 0 ? (
        <ul className={styles.list}>
          {visibleAlerts.map((alert) => (
            <li
              key={alert.id}
              className={styles.row}
              data-alert-id={alert.id}
              data-alert-kind={alert.kind}
              data-alert-tone={alert.tone}
              data-alert-level={alert.level}
            >
              <span className={styles.iconWrap} data-tone={alert.tone}>
                <AlertGlyph kind={alert.kind} />
              </span>

              <div className={styles.copy}>
                <span className={styles.metaPrefix}>
                  <span className={styles.source}>{alert.source}</span>
                  <span aria-hidden="true"> · </span>
                  <span className={styles.type}>{alert.typeLabel}</span>
                </span>
                <span className={styles.headline}>{alert.headline}</span>
                <time className={styles.issued} dateTime={new Date(alert.issuedAt).toISOString()}>
                  issued {formatIssuedUtc(alert.issuedAt)}
                </time>
              </div>

              <div className={styles.actions}>
                <PanelViewLink className={styles.link} href={alert.href}>
                  Panel <span aria-hidden="true">›</span>
                </PanelViewLink>
                <a className={styles.link} href={alert.agencyUrl}>
                  Agency <span aria-hidden="true">↗</span>
                </a>
                <button
                  type="button"
                  className={styles.collapseButton}
                  onClick={() => collapseAlert(alert.id)}
                  aria-label={`Collapse ${alert.source} ${alert.typeLabel.toLowerCase()}: ${alert.headline}`}
                  title="Collapse for this session"
                >
                  Hide
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {(overflowCount > 0 || showAll || hiddenInSessionCount > 0) && (
        <div className={styles.footerBar}>
          {overflowCount > 0 && !showAll && (
            <button
              type="button"
              className={styles.moreButton}
              onClick={() => setShowAll(true)}
            >
              +{overflowCount} more {overflowCount === 1 ? "alert" : "alerts"}
            </button>
          )}
          {showAll && activeAlerts.length > MAX_VISIBLE_ALERTS && (
            <button
              type="button"
              className={styles.moreButton}
              onClick={() => setShowAll(false)}
            >
              Show top {MAX_VISIBLE_ALERTS} alerts
            </button>
          )}
          {hiddenInSessionCount > 0 && (
            <button
              type="button"
              className={styles.moreButton}
              onClick={restoreCollapsedAlerts}
            >
              Show {hiddenInSessionCount} collapsed {hiddenInSessionCount === 1 ? "alert" : "alerts"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
