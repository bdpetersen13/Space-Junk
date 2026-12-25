import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LaunchesRecentLoading, LaunchesRecentPanel } from "./panel";

export const metadata: Metadata = { title: "Recent Launches | Space Junk" };

export default async function LaunchesRecentPage() {
  await connection();
  return (
    <Suspense fallback={<LaunchesRecentLoading view="expanded" />}>
      <LaunchesRecentPanel view="expanded" />
    </Suspense>
  );
}
