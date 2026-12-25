import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LaunchesNextLoading, LaunchesNextPanel } from "./panel";

export const metadata: Metadata = { title: "Next Launch | Space Junk" };

export default async function LaunchesNextPage() {
  await connection();
  return (
    <Suspense fallback={<LaunchesNextLoading view="expanded" />}>
      <LaunchesNextPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
