import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CrewInSpaceLoading, CrewInSpacePanel } from "./panel";

export const metadata: Metadata = { title: "People in Space | Space Junk" };

export default async function CrewInSpacePage() {
  await connection();
  return (
    <Suspense fallback={<CrewInSpaceLoading view="expanded" />}>
      <CrewInSpacePanel view="expanded" />
    </Suspense>
  );
}
