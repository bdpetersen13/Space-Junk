import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EonetLoading, EonetPanel } from "./panel";

export const metadata: Metadata = { title: "Earth Events | Space Junk" };
export const fetchCache = "default-cache";

export default async function ExpandedEonetPage() {
  await connection();
  return (
    <Suspense fallback={<EonetLoading view="expanded" />}>
      <EonetPanel view="expanded" />
    </Suspense>
  );
}
