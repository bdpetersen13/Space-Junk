import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DsnNowLoading, DsnNowPanel } from "./panel";

export const metadata: Metadata = { title: "Who's Phoning Home | Space Junk" };

export default async function DsnNowPage() {
  await connection();
  return (
    <Suspense fallback={<DsnNowLoading view="expanded" />}>
      <DsnNowPanel view="expanded" />
    </Suspense>
  );
}
