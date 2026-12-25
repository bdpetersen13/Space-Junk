import type { PanelView } from "@/components/dashboard/panel-frame";
import { SkyAuroraClient } from "./aurora.client";

export function SkyAuroraPanel({ view = "dashboard" }: { view?: PanelView }) {
  return <SkyAuroraClient view={view} />;
}
