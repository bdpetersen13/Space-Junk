import type { PanelView } from "@/components/dashboard/panel-frame";
import { SkyPassesClient } from "./passes.client";

export function SkyPassesPanel({ view = "dashboard" }: { view?: PanelView }) {
  return <SkyPassesClient view={view} />;
}
