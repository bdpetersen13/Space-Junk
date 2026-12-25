import { connection } from "next/server";
import { Suspense } from "react";
import { ApodLoading, ApodPanel } from "@/app/panels/apod/panel";
import { selectedApodDate } from "@/app/panels/apod/dates";
import { OverviewAlertsPanel } from "@/app/panels/overview-alerts/panel";
import { OverviewNowLoading, OverviewNowPanel } from "@/app/panels/overview-now/panel";
import {
  OverviewTimelineLoading,
  OverviewTimelinePanel,
} from "@/app/panels/overview-timeline/panel";
import { ConsoleNav } from "@/components/console/console-nav";
import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh.client";
import { ObservatoryBackground } from "@/components/dashboard/observatory-background";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { OverviewFooter } from "@/components/overview/overview-footer";
import { OverviewTiles } from "@/components/overview/overview-tiles";
import styles from "@/components/overview/overview.module.css";

export const fetchCache = "default-cache";

export default async function Overview({ searchParams }: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const apodDate = selectedApodDate((await searchParams).apod, today);

  return (
    <div className="dashboard">
      <ObservatoryBackground />
      <DashboardRefresh />
      <DashboardHeader now={now} navigation={<ConsoleNav />} />
      <main className={styles.overview} aria-label="Overview">
        <Suspense fallback={null}>
          <OverviewAlertsPanel now={now} />
        </Suspense>
        <div className={styles.hero}>
          <Suspense fallback={<ApodLoading />}>
            <ApodPanel selectedDate={apodDate} today={today} />
          </Suspense>
          <Suspense fallback={<OverviewNowLoading />}>
            <OverviewNowPanel now={now} />
          </Suspense>
        </div>
        <OverviewTiles now={now.getTime()} />
        <Suspense fallback={<OverviewTimelineLoading />}>
          <OverviewTimelinePanel now={now} />
        </Suspense>
      </main>
      <OverviewFooter
        panels={[
          "apod",
          "overview-alerts",
          "overview-now",
          "overview-timeline",
          "overview-tile-orbit",
          "overview-tile-earth",
          "overview-tile-launches-crew",
          "overview-tile-deep-space",
          "overview-tile-near-earth",
          "overview-tile-sky",
        ]}
      />
    </div>
  );
}
