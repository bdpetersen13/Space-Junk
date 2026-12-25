import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LaunchesUpcomingLoading, LaunchesUpcomingPanel } from "./panel";

export const metadata: Metadata = { title: "Launch Schedule | Space Junk" };

export default async function LaunchesUpcomingPage() {
  await connection();
  return (
    <Suspense fallback={<LaunchesUpcomingLoading view="expanded" />}>
      <LaunchesUpcomingPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
