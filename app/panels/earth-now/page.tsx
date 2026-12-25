import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EarthNowLoading, EarthNowPanel } from "./panel";

export const metadata: Metadata = { title: "Earth Now | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedEarthNowPage() {
  await connection();
  return (
    <Suspense fallback={<EarthNowLoading view="expanded" />}>
      <EarthNowPanel view="expanded" />
    </Suspense>
  );
}
