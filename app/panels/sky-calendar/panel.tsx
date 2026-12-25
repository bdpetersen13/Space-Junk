import type { PanelView } from "@/components/dashboard/panel-frame";
import { SkyCalendarClient } from "./calendar.client";

export function SkyCalendarPanel({ view = "dashboard" }: { view?: PanelView }) {
  return <SkyCalendarClient view={view} />;
}
