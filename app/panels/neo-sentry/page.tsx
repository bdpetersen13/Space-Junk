import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NeoSentryLoading, NeoSentryPanel } from "./panel";

export const metadata: Metadata = { title: "Impact risk watch | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedNeoSentryPage() {
  await connection();
  const now = new Date();
  return (
    <Suspense fallback={<NeoSentryLoading view="expanded" />}>
      <NeoSentryPanel now={now} view="expanded" />
    </Suspense>
  );
}
