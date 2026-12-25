import type { PanelView } from "@/components/dashboard/panel-frame";
import { getSocrates } from "@/lib/server/sources/celestrak";
import { OrbitField } from "./orbit-field.client";

export function OrbitFieldPanel({ view = "dashboard" }: { view?: PanelView }) {
  const conjunctions = getSocrates().then((result) => result.status === "ready"
    ? result.data.pairs.map(({ primary, secondary, tca }) => ({ ids: [primary.id, secondary.id], tca }))
    : null);
  return <OrbitField view={view} conjunctions={conjunctions} />;
}
