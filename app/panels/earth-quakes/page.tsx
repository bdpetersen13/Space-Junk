import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { isQuakeProduct } from "@/lib/sources/usgs/feed";
import { EarthQuakesLoading, EarthQuakesPanel } from "./panel";

export const metadata: Metadata = { title: "Earthquakes | Space Junk" };

export default async function EarthQuakesPage({ searchParams }: {
  searchParams: Promise<{ range?: string | string[] }>;
}) {
  await connection();
  const { range } = await searchParams;
  return <Suspense fallback={<EarthQuakesLoading view="expanded" />}>
    <EarthQuakesPanel now={new Date()} view="expanded" product={isQuakeProduct(range) ? range : undefined} />
  </Suspense>;
}
