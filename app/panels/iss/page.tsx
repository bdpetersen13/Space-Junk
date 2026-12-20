import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { IssLoading, IssPanel } from "./panel";

export const metadata: Metadata = { title: "ISS Tracker | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedIssPage() {
  await connection();
  return (
    <Suspense fallback={<IssLoading view="expanded" />}>
      <IssPanel view="expanded" />
    </Suspense>
  );
}
