import { connection } from "next/server";
import { Suspense } from "react";
import { SunNowLoading, SunNowPanel } from "./panel";

export default async function SunNowPage() {
  await connection();
  return (
    <Suspense fallback={<SunNowLoading view="expanded" />}>
      <SunNowPanel now={new Date()} view="expanded" />
    </Suspense>
  );
}
