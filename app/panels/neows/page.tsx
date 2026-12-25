import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NeoLoading, NeoPanel } from "./panel";

export const metadata: Metadata = { title: "Close approaches | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedNeoPage() {
  await connection();
  return (
    <Suspense fallback={<NeoLoading view="expanded" />}>
      <NeoPanel view="expanded" />
    </Suspense>
  );
}
