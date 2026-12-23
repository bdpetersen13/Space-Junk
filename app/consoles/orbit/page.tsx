import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { IssLoading, IssPanel } from "@/app/panels/iss/panel";
import { OrbitCensusLoading, OrbitCensusPanel } from "@/app/panels/orbit-census/panel";
import { OrbitConjunctionsLoading, OrbitConjunctionsPanel } from "@/app/panels/orbit-conjunctions/panel";
import { OrbitDebrisCloudsLoading, OrbitDebrisCloudsPanel } from "@/app/panels/orbit-debris-clouds/panel";
import { OrbitFieldPanel } from "@/app/panels/orbit-field/panel";
import { OrbitReentryLoading, OrbitReentryPanel } from "@/app/panels/orbit-reentry/panel";
import { TiangongLoading, TiangongPanel } from "@/app/panels/orbit-tiangong/panel";
import { ConsoleShell } from "@/components/console/console-shell";
import { OrbitFieldProvider } from "@/components/orbit/orbit-field-context.client";
import styles from "./orbit.module.css";

export const metadata: Metadata = { title: "Orbit | Space Junk" };

const sources = [
  { name: "Orbital data · CelesTrak", href: "https://celestrak.org/" },
  { name: "Imagery · NASA GIBS Blue Marble", href: "https://www.earthdata.nasa.gov/data/tools/gibs" },
  { name: "ISS position · WhereTheISS.at", href: "https://wheretheiss.at/" },
  { name: "Orbit propagation · satellite.js", href: "https://github.com/shashwatak/satellite-js" },
  { name: "3D field · globe.gl", href: "https://globe.gl/" },
];

export default async function OrbitConsolePage() {
  await connection();
  const now = new Date();
  return (
    <div className={styles.orbit}>
      <OrbitFieldProvider>
        <ConsoleShell slug="orbit" sources={sources}>
          <OrbitFieldPanel />
          <Suspense fallback={<OrbitCensusLoading />}><OrbitCensusPanel /></Suspense>
          <Suspense fallback={<OrbitConjunctionsLoading />}><OrbitConjunctionsPanel /></Suspense>
          <Suspense fallback={<OrbitReentryLoading />}><OrbitReentryPanel now={now} /></Suspense>
          <Suspense fallback={<IssLoading />}><IssPanel /></Suspense>
          <Suspense fallback={<TiangongLoading />}><TiangongPanel now={now} /></Suspense>
          <Suspense fallback={<OrbitDebrisCloudsLoading />}><OrbitDebrisCloudsPanel /></Suspense>
        </ConsoleShell>
      </OrbitFieldProvider>
    </div>
  );
}
