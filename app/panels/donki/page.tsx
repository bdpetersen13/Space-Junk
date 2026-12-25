import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DonkiLoading, DonkiPanel } from "./panel";

export const metadata: Metadata = { title: "Storm History | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedDonkiPage() {
  await connection();
  const now = new Date();
  return (
    <Suspense fallback={<DonkiLoading view="expanded" />}>
      <DonkiPanel now={now} view="expanded" />
    </Suspense>
  );
}
