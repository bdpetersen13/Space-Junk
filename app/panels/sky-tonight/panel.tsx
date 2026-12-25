import type { PanelView } from "@/components/dashboard/panel-frame";
import { SkyTonightClient } from "./tonight.client";

export function SkyTonightPanel({ view = "dashboard" }: { view?: PanelView }) {
  return <SkyTonightClient view={view} />;
}
