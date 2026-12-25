import Image from "next/image";
import type { ReactNode } from "react";
import { SourceStamp } from "@/components/console/source-stamp";
import type { PanelError } from "@/lib/panel-result";
import styles from "../wall.module.css";

export function WallSceneFrame({
  title,
  kicker,
  patch,
  source,
  observedAt,
  retrievedAt,
  stale,
  state = "ready",
  children,
}: {
  title: string;
  kicker: string;
  patch: string;
  source?: string;
  observedAt?: number | null;
  retrievedAt?: number;
  stale?: boolean;
  state?: "loading" | "ready" | "empty" | "error";
  children: ReactNode;
}) {
  return (
    <div className={`panel ${styles.sceneCard}`} data-state={state}>
      <header className={styles.sceneHeader}>
        <div className={styles.sceneIdentity}>
          <Image
            className={styles.patch}
            src={patch}
            alt=""
            width={56}
            height={56}
            unoptimized
          />
          <div>
            <p className={styles.kicker}>{kicker}</p>
            <h2 className={styles.sceneTitle}>{title}</h2>
          </div>
        </div>
        {source && retrievedAt !== undefined && (
          <SourceStamp
            source={source}
            observedAt={observedAt ?? undefined}
            retrievedAt={retrievedAt}
            stale={stale}
          />
        )}
      </header>
      {children}
    </div>
  );
}

export function WallSceneError({
  title,
  error,
}: {
  title: string;
  error: PanelError;
}) {
  return (
    <div className={styles.errorBox} data-error-kind={error.kind}>
      <p className={styles.errorTitle}>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M8 2.25 14.25 13.5H1.75L8 2.25ZM8 6.25v3.5m0 1.75v.25" />
        </svg>
        {title}
      </p>
      <p className={styles.errorDetail}>{error.detail}</p>
    </div>
  );
}

export function WallSceneLoading({ title, patch }: { title: string; patch: string }) {
  return (
    <WallSceneFrame title={title} kicker="Loading scene" patch={patch} state="loading">
      <p className={styles.subheadline}>Loading {title} telemetry…</p>
    </WallSceneFrame>
  );
}
