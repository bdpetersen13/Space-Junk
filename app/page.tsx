import { connection } from "next/server";
import { Suspense } from "react";
import { ApodLoading, ApodPanel } from "@/app/panels/apod/panel";
import { selectedApodDate } from "@/app/panels/apod/dates";
import { DonkiLoading, DonkiPanel } from "@/app/panels/donki/panel";
import { EonetLoading, EonetPanel } from "@/app/panels/eonet/panel";
import { IssLoading, IssPanel } from "@/app/panels/iss/panel";
import { NeoLoading, NeoPanel } from "@/app/panels/neows/panel";
import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh.client";
import { ObservatoryBackground } from "@/components/dashboard/observatory-background";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";

export const fetchCache = "default-cache";

export default async function Dashboard({ searchParams }: {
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
      <DashboardHeader now={now} />
      <main className="dashboard-grid" aria-label="Space Junk panels">
        <Suspense fallback={<ApodLoading />}>
          <ApodPanel selectedDate={apodDate} today={today} />
        </Suspense>
        <Suspense fallback={<NeoLoading />}>
          <NeoPanel today={today} />
        </Suspense>
        <Suspense fallback={<EonetLoading />}>
          <EonetPanel />
        </Suspense>
        <Suspense fallback={<IssLoading />}>
          <IssPanel />
        </Suspense>
        <Suspense fallback={<DonkiLoading />}>
          <DonkiPanel now={now} />
        </Suspense>
      </main>
    </div>
  );
}
