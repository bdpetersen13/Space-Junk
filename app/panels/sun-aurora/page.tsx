import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuroraLoading, AuroraPanel } from "./panel";

export const metadata: Metadata = { title: "Aurora Forecast | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedAuroraPage() {
  await connection();
  return (
    <Suspense fallback={<AuroraLoading view="expanded" />}>
      <AuroraPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
