import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EarthVitalsLoading, EarthVitalsPanel } from "./panel";

export const metadata: Metadata = { title: "Vital Signs | Space Junk" };

export default async function EarthVitalsPage() {
  await connection();
  return <Suspense fallback={<EarthVitalsLoading view="expanded" />}>
    <EarthVitalsPanel view="expanded" now={new Date()} />
  </Suspense>;
}
