import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DeepSpaceSpotlightLoading, DeepSpaceSpotlightPanel } from "./panel";

export const metadata: Metadata = { title: "Observatory Spotlight | Space Junk" };

export default async function DeepSpaceSpotlightPage() {
  await connection();
  return (
    <Suspense fallback={<DeepSpaceSpotlightLoading view="expanded" />}>
      <DeepSpaceSpotlightPanel view="expanded" />
    </Suspense>
  );
}
