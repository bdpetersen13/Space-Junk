import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DonkiLoading, DonkiPanel } from "@/app/panels/donki/panel";
import { SunAlertsLoading, SunAlertsPanel } from "@/app/panels/sun-alerts/panel";
import { AuroraLoading, AuroraPanel } from "@/app/panels/sun-aurora/panel";
import { CmeLoading, CmePanel } from "@/app/panels/sun-cme/panel";
import { SunCycleLoading, SunCyclePanel } from "@/app/panels/sun-cycle/panel";
import { SolarImageryLoading, SolarImageryPanel } from "@/app/panels/sun-imagery/panel";
import { SunNowLoading, SunNowPanel } from "@/app/panels/sun-now/panel";
import { SolarWindLoading, SolarWindPanel } from "@/app/panels/sun-wind/panel";
import { XrayLoading, XrayPanel } from "@/app/panels/sun-xray/panel";
import { ConsoleShell } from "@/components/console/console-shell";
import styles from "./sun.module.css";

export const metadata: Metadata = { title: "Sun | Space Junk" };

const sources = [
  { name: "NOAA Space Weather Prediction Center", href: "https://www.spaceweather.gov/" },
  { name: "NASA DONKI (CCMC)", href: "https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html" },
  { name: "NASA/SDO and the AIA and HMI science teams", href: "https://sdo.gsfc.nasa.gov/data/" },
  { name: "SOHO/LASCO (ESA & NASA)", href: "https://soho.nascom.nasa.gov/data/realtime-images.html" },
  { name: "NASA GIBS imagery", href: "https://www.earthdata.nasa.gov/data/tools/gibs" },
];

export default async function SunConsolePage() {
  await connection();
  const now = new Date();
  return (
    <div className={styles.sun}>
      <ConsoleShell slug="sun" sources={sources}>
        <Suspense fallback={<SunNowLoading />}><SunNowPanel now={now} /></Suspense>
        <Suspense fallback={<SolarImageryLoading />}><SolarImageryPanel now={now} /></Suspense>
        <Suspense fallback={<XrayLoading view="dashboard" />}><XrayPanel now={now} /></Suspense>
        <Suspense fallback={<SolarWindLoading view="dashboard" />}><SolarWindPanel now={now} /></Suspense>
        <Suspense fallback={<AuroraLoading />}><AuroraPanel now={now} /></Suspense>
        <Suspense fallback={<SunAlertsLoading view="dashboard" />}><SunAlertsPanel now={now} /></Suspense>
        <Suspense fallback={<CmeLoading view="dashboard" />}><CmePanel now={now} /></Suspense>
        <Suspense fallback={<SunCycleLoading view="dashboard" />}><SunCyclePanel now={now} /></Suspense>
        <Suspense fallback={<DonkiLoading />}><DonkiPanel now={now} /></Suspense>
      </ConsoleShell>
    </div>
  );
}
