import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NeoRulerLoading, NeoRulerPanel } from "./panel";

export const metadata: Metadata = { title: "How close is close? | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedNeoRulerPage() {
  await connection();
  return (
    <Suspense fallback={<NeoRulerLoading view="expanded" />}>
      <NeoRulerPanel view="expanded" />
    </Suspense>
  );
}
