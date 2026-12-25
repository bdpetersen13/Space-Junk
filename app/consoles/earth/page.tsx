import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EarthDisastersLoading, EarthDisastersPanel } from "@/app/panels/earth-disasters/panel";
import { EarthEpicLoading, EarthEpicPanel } from "@/app/panels/earth-epic/panel";
import { EarthNowLoading, EarthNowPanel } from "@/app/panels/earth-now/panel";
import { EarthQuakesLoading, EarthQuakesPanel } from "@/app/panels/earth-quakes/panel";
import { EarthStormsLoading, EarthStormsPanel } from "@/app/panels/earth-storms/panel";
import { EarthVitalsLoading, EarthVitalsPanel } from "@/app/panels/earth-vitals/panel";
import { EonetLoading, EonetPanel } from "@/app/panels/eonet/panel";
import { ConsoleShell } from "@/components/console/console-shell";
import { EarthFocusProvider } from "@/components/earth/earth-focus.client";
import styles from "./earth.module.css";

export const metadata: Metadata = { title: "Earth | Space Junk" };

const sources = [
  { name: "Imagery · NASA GIBS (NOAA-20 VIIRS, VIIRS Black Marble, IMERG)", href: "https://www.earthdata.nasa.gov/data/tools/gibs" },
  { name: "Earthquakes · USGS", href: "https://earthquake.usgs.gov/earthquakes/" },
  { name: "Disaster alerts · GDACS (European Commission, UN)", href: "https://www.gdacs.org/" },
  { name: "Tropical cyclones · NOAA NHC", href: "https://www.nhc.noaa.gov/" },
  { name: "Aurora forecast · NOAA SWPC", href: "https://www.spaceweather.gov/products/aurora-30-minute-forecast" },
  { name: "Data · NOAA Global Monitoring Laboratory (Mauna Loa Observatory)", href: "https://gml.noaa.gov/ccgg/trends/" },
  { name: "NASA GISS GISTEMP", href: "https://data.giss.nasa.gov/gistemp/" },
  { name: "NSIDC Sea Ice Index", href: "https://nsidc.org/data/g02135" },
  { name: "NASA EPIC", href: "https://epic.gsfc.nasa.gov/" },
  { name: "NASA EONET", href: "https://eonet.gsfc.nasa.gov/" },
];

export default async function EarthConsolePage() {
  await connection();
  return (
    <div className={styles.earth}>
      <EarthFocusProvider>
        <ConsoleShell slug="earth" sources={sources}>
          <Suspense fallback={<EarthNowLoading />}><EarthNowPanel /></Suspense>
          <Suspense fallback={<EarthQuakesLoading />}><EarthQuakesPanel /></Suspense>
          <Suspense fallback={<EarthDisastersLoading />}><EarthDisastersPanel /></Suspense>
          <Suspense fallback={<EarthStormsLoading />}><EarthStormsPanel /></Suspense>
          <Suspense fallback={<EonetLoading />}><EonetPanel /></Suspense>
          <Suspense fallback={<EarthVitalsLoading />}><EarthVitalsPanel /></Suspense>
          <Suspense fallback={<EarthEpicLoading />}><EarthEpicPanel /></Suspense>
        </ConsoleShell>
      </EarthFocusProvider>
    </div>
  );
}
