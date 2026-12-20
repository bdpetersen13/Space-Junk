import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NeoLoading, NeoPanel } from "./panel";

export const metadata: Metadata = { title: "Near-Earth Objects | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedNeoPage() {
  await connection();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Suspense fallback={<NeoLoading view="expanded" />}>
      <NeoPanel today={today} view="expanded" />
    </Suspense>
  );
}
