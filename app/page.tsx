import { connection } from "next/server";
import { Suspense } from "react";
import { ApodLoading, ApodPanel } from "@/app/panels/apod/panel";
import { selectedApodDate } from "@/app/panels/apod/dates";
import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh.client";
import { ObservatoryBackground } from "@/components/dashboard/observatory-background";
import { PanelFrame } from "@/components/dashboard/panel-frame";
import { LocalClock } from "@/components/dashboard/local-clock.client";

export const fetchCache = "default-cache";

const placeholders = [
  { id: "neows", title: "Near-Earth Objects", label: "Upcoming approaches" },
  { id: "donki", title: "Space Weather", label: "Solar activity" },
  { id: "eonet", title: "Earth Events", label: "Natural events" },
  { id: "iss", title: "ISS Tracker", label: "International Space Station" },
];

export default async function Dashboard({ searchParams }: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const today = new Date().toISOString().slice(0, 10);
  const apodDate = selectedApodDate((await searchParams).apod, today);

  return (
    <div className="dashboard">
      <ObservatoryBackground />
      <DashboardRefresh />
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <span className="earth-mark" aria-hidden="true" />
          <h1>Space Junk</h1>
        </div>
        <p className="dashboard-descriptor">Earth Mission-Control Dashboard</p>
        <Suspense fallback={<p className="local-clock"><span>Local</span><span>—</span></p>}>
          <LocalClock initialTime={new Date().toISOString()} />
        </Suspense>
      </header>
      <main className="dashboard-grid" aria-label="Space Junk panels">
        <Suspense fallback={<ApodLoading />}>
          <ApodPanel selectedDate={apodDate} today={today} />
        </Suspense>
        {placeholders.map(({ id, title, label }) => (
          <PanelFrame key={id} id={id} title={title} label={label} state="placeholder">
            <p className="panel-placeholder">
              <span className="placeholder-dot" aria-hidden="true" />
              Awaiting integration
            </p>
          </PanelFrame>
        ))}
      </main>
    </div>
  );
}
