import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { TiangongLoading, TiangongPanel } from "./panel";

export const metadata: Metadata = { title: "Tiangong | Space Junk" };

export default async function ExpandedTiangongPage() {
  await connection();
  return (
    <Suspense fallback={<TiangongLoading view="expanded" />}>
      <TiangongPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
