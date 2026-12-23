import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EarthEpicLoading, EarthEpicPanel } from "./panel";

export const metadata: Metadata = { title: "Earth from a Million Miles | Space Junk" };

export default async function EarthEpicPage() {
  await connection();
  return <Suspense fallback={<EarthEpicLoading view="expanded" />}>
    <EarthEpicPanel view="expanded" />
  </Suspense>;
}
