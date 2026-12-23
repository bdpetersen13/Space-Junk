import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrbitDebrisCloudsLoading, OrbitDebrisCloudsPanel } from "./panel";

export const metadata: Metadata = { title: "Debris Clouds | Space Junk" };

export default async function ExpandedDebrisCloudsPage() {
  await connection();
  return (
    <Suspense fallback={<OrbitDebrisCloudsLoading view="expanded" />}>
      <OrbitDebrisCloudsPanel view="expanded" />
    </Suspense>
  );
}
