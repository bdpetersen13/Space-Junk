"use client";

import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { useOrbitFieldContext } from "@/components/orbit/orbit-field-context.client";
import shared from "@/components/orbit/support-panel.module.css";
import type { SetId } from "@/lib/sources/celestrak/sets";

export function CloudLink({ set, inclination, name }: { set: SetId; inclination: number; name: string }) {
  const { connected, showCloud } = useOrbitFieldContext();
  return connected ? (
    <button type="button" className={shared.action} onClick={() => showCloud(set, inclination)}>
      Show on globe<span className="sr-only"> · {name}</span>
    </button>
  ) : <PanelViewLink href="/consoles/orbit" className={shared.action}>Open Orbit globe</PanelViewLink>;
}
