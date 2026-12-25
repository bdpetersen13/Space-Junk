import type { PanelView } from "@/components/dashboard/panel-frame";
import { SkyOverheadClient } from "./overhead.client";

export function SkyOverheadPanel({ view = "dashboard" }: { view?: PanelView }) {
  return <SkyOverheadClient view={view} />;
}
