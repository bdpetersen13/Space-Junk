import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EarthDisastersLoading, EarthDisastersPanel } from "./panel";

export const metadata: Metadata = { title: "Disaster Alerts | Space Junk" };

export default async function EarthDisastersPage() {
  await connection();
  return <Suspense fallback={<EarthDisastersLoading view="expanded" />}>
    <EarthDisastersPanel view="expanded" />
  </Suspense>;
}
