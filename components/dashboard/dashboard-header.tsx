import { Suspense, type ReactNode } from "react";
import { LocalClock } from "./local-clock.client";

export function DashboardHeader({ now, navigation }: { now: Date; navigation?: ReactNode }) {
  const Wordmark = navigation ? "p" : "h1";
  return (
    <header className="dashboard-header">
      <div className="dashboard-brand">
        <span className="earth-mark" aria-hidden="true" />
        <Wordmark className={navigation ? "dashboard-name" : undefined}>Space Junk</Wordmark>
      </div>
      <p className="dashboard-descriptor">Earth Mission-Control Dashboard</p>
      <Suspense fallback={<p className="local-clock"><span>Local</span><span>—</span></p>}>
        <LocalClock initialTime={now.toISOString()} />
      </Suspense>
      {navigation}
    </header>
  );
}
