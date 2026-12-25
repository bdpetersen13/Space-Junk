import type { Metadata } from "next";
import { SkyLocationProvider } from "@/app/panels/sky-location/location-store.client";
import { SkyTonightPanel } from "./panel";

export const metadata: Metadata = { title: "Tonight | Space Junk" };

export default function ExpandedSkyTonightPage() {
  return (
    <SkyLocationProvider>
      <SkyTonightPanel view="expanded" />
    </SkyLocationProvider>
  );
}
