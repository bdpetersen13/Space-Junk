import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrbitReentryLoading, OrbitReentryPanel } from "./panel";

export const metadata: Metadata = { title: "Reentry Watch | Space Junk" };

export default async function ExpandedReentryPage() {
  await connection();
  return (
    <Suspense fallback={<OrbitReentryLoading view="expanded" />}>
      <OrbitReentryPanel view="expanded" now={new Date()} />
    </Suspense>
  );
}
