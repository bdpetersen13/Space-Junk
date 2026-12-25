import type { PanelView } from "@/components/dashboard/panel-frame";
import { LocationBar } from "./location-bar.client";

export function SkyLocationPanel({ view = "dashboard" }: { view?: PanelView }) {
  return <LocationBar view={view} />;
}
