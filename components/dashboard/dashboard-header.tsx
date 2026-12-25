import { Suspense, type ReactNode } from "react";
import { LocalClock } from "./local-clock.client";

export function DashboardHeader({ now, navigation, wordmarkHeading = true }: {
  now: Date;
  navigation?: ReactNode;
  wordmarkHeading?: boolean;
}) {
  const Wordmark = wordmarkHeading ? "h1" : "p";
  return (
    <header className="dashboard-header">
      <div className="dashboard-brand">
        <span className="earth-mark" aria-hidden="true" />
        <Wordmark className={wordmarkHeading ? undefined : "dashboard-name"}>Space Junk</Wordmark>
      </div>
      <p className="dashboard-descriptor">Earth Mission-Control Dashboard</p>
      <Suspense fallback={<p className="local-clock"><span>Local</span><span>—</span></p>}>
        <LocalClock initialTime={now.toISOString()} />
      </Suspense>
      {navigation}
    </header>
  );
}
