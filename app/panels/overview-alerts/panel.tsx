import { AlertStrip } from "./alert-strip.client";
import { getOverviewAlerts } from "./data";

export async function OverviewAlertsPanel({ now }: { now: Date }) {
  const alerts = await getOverviewAlerts(now);
  if (alerts.length === 0) return null;
  return <AlertStrip alerts={alerts} />;
}
