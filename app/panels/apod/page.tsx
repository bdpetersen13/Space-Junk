import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { selectedApodDate } from "./dates";
import { ApodLoading, ApodPanel } from "./panel";

export const metadata: Metadata = {
  title: "Astronomy Picture of the Day | Space Junk",
};

export const fetchCache = "default-cache";

export default async function ExpandedApodPage({ searchParams }: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const today = new Date().toISOString().slice(0, 10);
  const apodDate = selectedApodDate((await searchParams).apod, today);

  return (
    <Suspense fallback={<ApodLoading view="expanded" />}>
      <ApodPanel selectedDate={apodDate} today={today} view="expanded" />
    </Suspense>
  );
}
