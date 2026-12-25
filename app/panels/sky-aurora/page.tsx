import type { Metadata } from "next";
import { SkyLocationProvider } from "@/app/panels/sky-location/location-store.client";
import { SkyAuroraPanel } from "./panel";

export const metadata: Metadata = { title: "Aurora chance | Space Junk" };

export default function ExpandedSkyAuroraPage() {
  return (
    <SkyLocationProvider>
      <SkyAuroraPanel view="expanded" />
    </SkyLocationProvider>
  );
}
