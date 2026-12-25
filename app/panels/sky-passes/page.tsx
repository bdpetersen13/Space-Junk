import type { Metadata } from "next";
import { SkyLocationProvider } from "@/app/panels/sky-location/location-store.client";
import { SkyElementsProvider } from "@/components/sky/sky-elements-context.client";
import { SkyPassesPanel } from "./panel";

export const metadata: Metadata = { title: "Visible passes | Space Junk" };

export default function ExpandedSkyPassesPage() {
  return (
    <SkyLocationProvider>
      <SkyElementsProvider>
        <SkyPassesPanel view="expanded" />
      </SkyElementsProvider>
    </SkyLocationProvider>
  );
}
