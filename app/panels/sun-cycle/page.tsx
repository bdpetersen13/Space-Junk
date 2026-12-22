import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SunCycleLoading, SunCyclePanel } from "./panel";

export const metadata: Metadata = { title: "Solar Cycle 25 | Space Junk" };

export default async function ExpandedSunCyclePage() {
  await connection();
  return (
    <Suspense fallback={<SunCycleLoading view="expanded" />}>
      <SunCyclePanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
