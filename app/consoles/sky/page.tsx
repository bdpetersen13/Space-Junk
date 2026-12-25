import type { Metadata } from "next";
import { connection } from "next/server";
import { SkyAuroraPanel } from "@/app/panels/sky-aurora/panel";
import { SkyCalendarPanel } from "@/app/panels/sky-calendar/panel";
import { SkyLocationProvider } from "@/app/panels/sky-location/location-store.client";
import { SkyLocationPanel } from "@/app/panels/sky-location/panel";
import { SkyOverheadPanel } from "@/app/panels/sky-overhead/panel";
import { SkyPassesPanel } from "@/app/panels/sky-passes/panel";
import { SkyTonightPanel } from "@/app/panels/sky-tonight/panel";
import { ConsoleShell } from "@/components/console/console-shell";
import { SkyElementsProvider } from "@/components/sky/sky-elements-context.client";
import styles from "./sky.module.css";

export const metadata: Metadata = { title: "Sky | Space Junk" };

const sources = [
  {
    name: "Positions computed in your browser with satellite.js and astronomy-engine",
    href: "https://github.com/cosinekitty/astronomy",
  },
  {
    name: "Orbital data: CelesTrak",
    href: "https://celestrak.org/",
  },
  {
    name: "Aurora: NOAA SWPC OVATION",
    href: "https://www.spaceweather.gov/products/aurora-30-minute-forecast",
  },
  {
    name: "Meteor showers: IMO",
    href: "https://www.imo.net/meteor-shower-calendar-2027/",
  },
  {
    name: "City list: Natural Earth (public domain)",
    href: "https://www.naturalearthdata.com/about/terms-of-use/",
  },
];

export default async function SkyConsolePage() {
  await connection();

  return (
    <div className={styles.sky}>
      <SkyLocationProvider>
        <SkyElementsProvider>
          <ConsoleShell slug="sky" sources={sources}>
            <SkyLocationPanel />
            <SkyTonightPanel />
            <SkyPassesPanel />
            <SkyOverheadPanel />
            <SkyAuroraPanel />
            <SkyCalendarPanel />
          </ConsoleShell>
        </SkyElementsProvider>
      </SkyLocationProvider>
    </div>
  );
}
