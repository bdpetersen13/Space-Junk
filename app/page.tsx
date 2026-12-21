import { connection } from "next/server";
import { Suspense } from "react";
import { ApodLoading, ApodPanel } from "@/app/panels/apod/panel";
import { selectedApodDate } from "@/app/panels/apod/dates";
import { DonkiLoading, DonkiPanel } from "@/app/panels/donki/panel";
import { EonetLoading, EonetPanel } from "@/app/panels/eonet/panel";
import { IssLoading, IssPanel } from "@/app/panels/iss/panel";
import { NeoLoading, NeoPanel } from "@/app/panels/neows/panel";
import { OverviewNowLoading, OverviewNowPanel } from "@/app/panels/overview-now/panel";
import { ConsoleNav } from "@/components/console/console-nav";
import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh.client";
import { ObservatoryBackground } from "@/components/dashboard/observatory-background";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { OverviewFooter } from "@/components/overview/overview-footer";
import { OverviewTiles } from "@/components/overview/overview-tiles";
import styles from "@/components/overview/overview.module.css";
import { consoles } from "@/lib/consoles";

export const fetchCache = "default-cache";

export default async function Overview({ searchParams }: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const apodDate = selectedApodDate((await searchParams).apod, today);
  const transitionPanels = ([
    { id: "neows", console: "near-earth", fallback: <NeoLoading />, panel: <NeoPanel today={today} /> },
    { id: "donki", console: "sun", fallback: <DonkiLoading />, panel: <DonkiPanel now={now} /> },
    { id: "eonet", console: "earth", fallback: <EonetLoading />, panel: <EonetPanel /> },
    { id: "iss", console: "orbit", fallback: <IssLoading />, panel: <IssPanel /> },
  ] as const).filter((panel) => !consoles.some(({ slug, shipped }) => slug === panel.console && shipped));

  return (
    <div className="dashboard">
      <ObservatoryBackground />
      <DashboardRefresh />
      <DashboardHeader now={now} navigation={<ConsoleNav />} />
      <main className={styles.overview} aria-label="Overview">
        {/* Agency alert strip mounts here when its sources have shipped. */}
        <div className={styles.hero}>
          <Suspense fallback={<ApodLoading />}>
            <ApodPanel selectedDate={apodDate} today={today} />
          </Suspense>
          <Suspense fallback={<OverviewNowLoading />}>
            <OverviewNowPanel />
          </Suspense>
        </div>
        <OverviewTiles now={now.getTime()} />
        {transitionPanels.length > 0 && (
          <section aria-labelledby="panels-heading">
            <h2 className={styles.sectionHeading} id="panels-heading">Panels</h2>
            <div className={styles.panels}>
              {transitionPanels.map(({ id, fallback, panel }) => (
                <Suspense key={id} fallback={fallback}>{panel}</Suspense>
              ))}
            </div>
          </section>
        )}
        {/* Cross-console timeline mounts here once consoles supply events. */}
      </main>
      <OverviewFooter panels={["apod", "overview-now", ...transitionPanels.map(({ id }) => id)]} />
    </div>
  );
}
