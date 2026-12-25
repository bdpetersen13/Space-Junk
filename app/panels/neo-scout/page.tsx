import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NeoScoutLoading, NeoScoutPanel } from "./panel";

export const metadata: Metadata = { title: "Fresh discoveries | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedNeoScoutPage() {
  await connection();
  return (
    <Suspense fallback={<NeoScoutLoading view="expanded" />}>
      <NeoScoutPanel view="expanded" />
    </Suspense>
  );
}
