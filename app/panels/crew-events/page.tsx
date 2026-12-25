import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CrewEventsLoading, CrewEventsPanel } from "./panel";

export const metadata: Metadata = { title: "Upcoming Events | Space Junk" };

export default async function CrewEventsPage() {
  await connection();
  return (
    <Suspense fallback={<CrewEventsLoading view="expanded" />}>
      <CrewEventsPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
