import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DeepSpaceDistancesLoading, DeepSpaceDistancesPanel } from "@/app/panels/deep-space-distances/panel";
import { DeepSpaceExoplanetsLoading, DeepSpaceExoplanetsPanel } from "@/app/panels/deep-space-exoplanets/panel";
import { DeepSpaceMarsLoading, DeepSpaceMarsPanel } from "@/app/panels/deep-space-mars/panel";
import { DeepSpaceSpotlightLoading, DeepSpaceSpotlightPanel } from "@/app/panels/deep-space-spotlight/panel";
import { DsnNowLoading, DsnNowPanel } from "@/app/panels/dsn-now/panel";
import { ConsoleShell } from "@/components/console/console-shell";
import styles from "./deep-space.module.css";

export const metadata: Metadata = { title: "Deep Space | Space Junk" };

const sources = [
  { name: "NASA Deep Space Network Now", href: "https://eyes.nasa.gov/apps/dsn-now/dsn.html" },
  { name: "JPL Horizons", href: "https://ssd.jpl.nasa.gov/horizons/" },
  { name: "NASA Exoplanet Archive (Caltech/IPAC)", href: "https://exoplanetarchive.ipac.caltech.edu/" },
  { name: "NASA/JPL-Caltech Mars Raw Images", href: "https://mars.nasa.gov/mars2020/multimedia/raw-images/" },
  { name: "Nancy Grace Roman Space Telescope (NASA/STScI/Caltech-IPAC)", href: "https://science.nasa.gov/mission/roman-space-telescope" },
];

export default async function DeepSpaceConsolePage() {
  await connection();
  const now = new Date();
  return (
    <div className={styles.deepSpace}>
      <ConsoleShell slug="deep-space" sources={sources}>
        <Suspense fallback={<DsnNowLoading />}><DsnNowPanel /></Suspense>
        <Suspense fallback={<DeepSpaceDistancesLoading />}><DeepSpaceDistancesPanel now={now} /></Suspense>
        <Suspense fallback={<DeepSpaceSpotlightLoading />}><DeepSpaceSpotlightPanel /></Suspense>
        <Suspense fallback={<DeepSpaceMarsLoading />}><DeepSpaceMarsPanel /></Suspense>
        <Suspense fallback={<DeepSpaceExoplanetsLoading />}><DeepSpaceExoplanetsPanel /></Suspense>
      </ConsoleShell>
    </div>
  );
}
