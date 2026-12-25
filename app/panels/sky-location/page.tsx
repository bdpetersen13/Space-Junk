import type { Metadata } from "next";
import { SkyLocationProvider } from "./location-store.client";
import { SkyLocationPanel } from "./panel";

export const metadata: Metadata = { title: "Your sky location | Space Junk" };

export default function ExpandedSkyLocationPage() {
  return (
    <SkyLocationProvider>
      <SkyLocationPanel view="expanded" />
    </SkyLocationProvider>
  );
}
