import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EarthStormsLoading, EarthStormsPanel } from "./panel";

export const metadata: Metadata = { title: "Tropical Cyclones | Space Junk" };

export default async function EarthStormsPage() {
  await connection();
  return <Suspense fallback={<EarthStormsLoading view="expanded" />}>
    <EarthStormsPanel now={new Date()} view="expanded" />
  </Suspense>;
}
