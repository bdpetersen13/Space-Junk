import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NeoFireballsLoading, NeoFireballsPanel } from "./panel";

export const metadata: Metadata = { title: "Fireballs | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedNeoFireballsPage() {
  await connection();
  return (
    <Suspense fallback={<NeoFireballsLoading view="expanded" />}>
      <NeoFireballsPanel view="expanded" />
    </Suspense>
  );
}
