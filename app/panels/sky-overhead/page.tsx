import type { Metadata } from "next";
import { SkyLocationProvider } from "@/app/panels/sky-location/location-store.client";
import { SkyElementsProvider } from "@/components/sky/sky-elements-context.client";
import { SkyOverheadPanel } from "./panel";

export const metadata: Metadata = { title: "Overhead now | Space Junk" };

export default function ExpandedSkyOverheadPage() {
  return (
    <SkyLocationProvider>
      <SkyElementsProvider>
        <SkyOverheadPanel view="expanded" />
      </SkyElementsProvider>
    </SkyLocationProvider>
  );
}
