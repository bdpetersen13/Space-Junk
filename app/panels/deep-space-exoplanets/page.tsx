import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DeepSpaceExoplanetsLoading, DeepSpaceExoplanetsPanel } from "./panel";

export const metadata: Metadata = { title: "Exoplanet Census | Space Junk" };

export default async function DeepSpaceExoplanetsPage() {
  await connection();
  return (
    <Suspense fallback={<DeepSpaceExoplanetsLoading view="expanded" />}>
      <DeepSpaceExoplanetsPanel view="expanded" />
    </Suspense>
  );
}
