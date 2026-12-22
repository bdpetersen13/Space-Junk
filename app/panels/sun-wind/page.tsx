import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SolarWindLoading, SolarWindPanel } from "./panel";

export const metadata: Metadata = { title: "Solar Wind at L1 | Space Junk" };

export default async function ExpandedSolarWindPage() {
  await connection();
  return (
    <Suspense fallback={<SolarWindLoading view="expanded" />}>
      <SolarWindPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
