import Image from "next/image";
import type { ReactNode } from "react";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import type { PanelError } from "@/lib/panel-result";
import { refreshOrbit } from "./refresh-orbit";
import styles from "./support-panel.module.css";

type Frame = { id: string; title: string; expandedHref?: string; label?: string };

export const orbitNumber = new Intl.NumberFormat("en-US");
export const orbitUtc = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "UTC", timeZoneName: "short",
});

export const orbitClassLabels = {
  station: "Station", payload: "Payload", "rocket-body": "Rocket body", debris: "Debris", unknown: "Unknown",
};

export function OrbitPanelLoading({ frame, view, label }: { frame: Frame; view?: PanelView; label: string }) {
  return (
    <PanelFrame {...frame} view={view} state="loading">
      <p className={styles.loading} role="status">{label}</p>
    </PanelFrame>
  );
}

export function OrbitTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.tableScroll} role="region" aria-label={label} tabIndex={0}>
      <table aria-label={label}>{children}</table>
    </div>
  );
}

export function OrbitEmpty({ title, icon }: { title: string; icon: "clear-orbit" | "no-reentries" }) {
  return (
    <div className={styles.empty}>
      <Image src={`/assets/orbit-icons/${icon}.png`} alt="" width={52} height={52} unoptimized />
      <p>{title}</p>
    </div>
  );
}

export type CelesTrakPanelError = PanelError & { nextAttemptAt?: number; retryAt?: number; permanent?: boolean };

export function OrbitSourceError({ title, error, expanded }: {
  title: string;
  error: CelesTrakPanelError;
  expanded?: boolean;
}) {
  return (
    <PanelState state="error" title={title} error={error} headingLevel={expanded ? 2 : 3}>
      {error.permanent ? (
        <p className={styles.muted}>CelesTrak stopped serving this query.</p>
      ) : (
        <form action={refreshOrbit}>
          <RetryButton nextAttemptAt={error.nextAttemptAt ?? error.retryAt} />
        </form>
      )}
    </PanelState>
  );
}
