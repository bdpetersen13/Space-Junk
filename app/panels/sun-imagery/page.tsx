import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SolarImageryLoading, SolarImageryPanel } from "./panel";

export const metadata: Metadata = { title: "The Sun Today | Space Junk" };

export default async function ExpandedSolarImageryPage() {
  await connection();
  return (
    <Suspense fallback={<SolarImageryLoading view="expanded" />}>
      <SolarImageryPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
