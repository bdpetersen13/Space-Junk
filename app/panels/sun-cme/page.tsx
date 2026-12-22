import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CmeLoading, CmePanel } from "./panel";

export const metadata: Metadata = { title: "Coronal Mass Ejections | Space Junk" };

export default async function ExpandedCmePage() {
  await connection();
  return (
    <Suspense fallback={<CmeLoading view="expanded" />}>
      <CmePanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
