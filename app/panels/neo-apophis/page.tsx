import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NeoApophisLoading, NeoApophisPanel } from "./panel";

export const metadata: Metadata = { title: "Apophis 2029 | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedNeoApophisPage() {
  await connection();
  const now = new Date();
  return (
    <Suspense fallback={<NeoApophisLoading view="expanded" />}>
      <NeoApophisPanel now={now} view="expanded" />
    </Suspense>
  );
}
