import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DeepSpaceMarsLoading, DeepSpaceMarsPanel } from "./panel";

export const metadata: Metadata = { title: "Mars Today | Space Junk" };

export default async function DeepSpaceMarsPage() {
  await connection();
  return (
    <Suspense fallback={<DeepSpaceMarsLoading view="expanded" />}>
      <DeepSpaceMarsPanel view="expanded" />
    </Suspense>
  );
}
