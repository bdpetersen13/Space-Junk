import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { XrayLoading, XrayPanel } from "./panel";

export const metadata: Metadata = { title: "Solar Flares | Space Junk" };

export default async function ExpandedSolarFlaresPage() {
  await connection();
  return (
    <Suspense fallback={<XrayLoading view="expanded" />}>
      <XrayPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
