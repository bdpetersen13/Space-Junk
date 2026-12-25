import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DeepSpaceDistancesLoading, DeepSpaceDistancesPanel } from "./panel";

export const metadata: Metadata = { title: "Where Are They Now | Space Junk" };

export default async function DeepSpaceDistancesPage() {
  await connection();
  return (
    <Suspense fallback={<DeepSpaceDistancesLoading view="expanded" />}>
      <DeepSpaceDistancesPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
