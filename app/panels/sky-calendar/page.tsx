import type { Metadata } from "next";
import { SkyLocationProvider } from "@/app/panels/sky-location/location-store.client";
import { SkyCalendarPanel } from "./panel";

export const metadata: Metadata = { title: "Sky calendar | Space Junk" };

export default function ExpandedSkyCalendarPage() {
  return (
    <SkyLocationProvider>
      <SkyCalendarPanel view="expanded" />
    </SkyLocationProvider>
  );
}
