import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CrewEventsLoading, CrewEventsPanel } from "@/app/panels/crew-events/panel";
import { CrewInSpaceLoading, CrewInSpacePanel } from "@/app/panels/crew-in-space/panel";
import { LaunchesNextLoading, LaunchesNextPanel } from "@/app/panels/launches-next/panel";
import { LaunchesRecentLoading, LaunchesRecentPanel } from "@/app/panels/launches-recent/panel";
import { LaunchesUpcomingLoading, LaunchesUpcomingPanel } from "@/app/panels/launches-upcoming/panel";
import { ConsoleShell } from "@/components/console/console-shell";
import styles from "./launches-crew.module.css";

export const metadata: Metadata = { title: "Launches & Crew | Space Junk" };

const sources = [
  {
    name: "Launch data: Launch Library 2 by The Space Devs",
    href: "https://thespacedevs.com/llapi",
  },
];

export default async function LaunchesCrewConsolePage() {
  await connection();
  const now = new Date();
  return (
    <div className={styles.launchesCrew}>
      <ConsoleShell slug="launches-crew" sources={sources}>
        <Suspense fallback={<LaunchesNextLoading />}><LaunchesNextPanel now={now} /></Suspense>
        <Suspense fallback={<CrewInSpaceLoading />}><CrewInSpacePanel /></Suspense>
        <Suspense fallback={<LaunchesUpcomingLoading />}><LaunchesUpcomingPanel now={now} /></Suspense>
        <Suspense fallback={<LaunchesRecentLoading />}><LaunchesRecentPanel /></Suspense>
        <Suspense fallback={<CrewEventsLoading />}><CrewEventsPanel now={now} /></Suspense>
      </ConsoleShell>
    </div>
  );
}
