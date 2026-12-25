import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrbitConjunctionsLoading, OrbitConjunctionsPanel } from "./panel";

export const metadata: Metadata = { title: "Conjunction Watch | Space Junk" };

export default async function ExpandedConjunctionsPage() {
  await connection();
  return (
    <Suspense fallback={<OrbitConjunctionsLoading view="expanded" />}>
      <OrbitConjunctionsPanel view="expanded" />
    </Suspense>
  );
}
