import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SunAlertsLoading, SunAlertsPanel } from "./panel";

export const metadata: Metadata = { title: "Alerts and Forecast | Space Junk" };

export default async function ExpandedSunAlertsPage() {
  await connection();
  return (
    <Suspense fallback={<SunAlertsLoading view="expanded" />}>
      <SunAlertsPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
