import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NeoApophisLoading, NeoApophisPanel } from "@/app/panels/neo-apophis/panel";
import { NeoFireballsLoading, NeoFireballsPanel } from "@/app/panels/neo-fireballs/panel";
import { NeoRulerLoading, NeoRulerPanel } from "@/app/panels/neo-ruler/panel";
import { NeoScoutLoading, NeoScoutPanel } from "@/app/panels/neo-scout/panel";
import { NeoSentryLoading, NeoSentryPanel } from "@/app/panels/neo-sentry/panel";
import { NeoLoading, NeoPanel } from "@/app/panels/neows/panel";
import { ConsoleShell } from "@/components/console/console-shell";
import { NearEarthFocusProvider } from "@/components/near-earth/near-earth-focus.client";
import styles from "./near-earth.module.css";

export const metadata: Metadata = { title: "Near-Earth | Space Junk" };

const sources = [
  {
    name: "Data: NASA/JPL CNEOS and Solar System Dynamics (CAD, Sentry, Scout, Fireball, SBDB)",
    href: "https://cneos.jpl.nasa.gov/",
  },
  {
    name: "JPL Solar System Dynamics APIs",
    href: "https://ssd-api.jpl.nasa.gov/",
  },
];

export default async function NearEarthConsolePage() {
  await connection();
  const now = new Date();

  return (
    <div className={styles.nearEarth}>
      <NearEarthFocusProvider>
        <ConsoleShell slug="near-earth" sources={sources}>
          <Suspense fallback={<NeoLoading />}>
            <NeoPanel />
          </Suspense>
          <Suspense fallback={<NeoApophisLoading />}>
            <NeoApophisPanel now={now} />
          </Suspense>
          <Suspense fallback={<NeoRulerLoading />}>
            <NeoRulerPanel />
          </Suspense>
          <Suspense fallback={<NeoSentryLoading />}>
            <NeoSentryPanel now={now} />
          </Suspense>
          <Suspense fallback={<NeoScoutLoading />}>
            <NeoScoutPanel />
          </Suspense>
          <Suspense fallback={<NeoFireballsLoading />}>
            <NeoFireballsPanel />
          </Suspense>
        </ConsoleShell>
      </NearEarthFocusProvider>
    </div>
  );
}
