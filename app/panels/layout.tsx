import { Suspense, type ReactNode } from "react";
import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh.client";
import { ObservatoryBackground } from "@/components/dashboard/observatory-background";
import { ExpandedPanelBackLink } from "@/components/dashboard/panel-view-link.client";

export default function ExpandedPanelsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="expanded-dashboard">
      <ObservatoryBackground />
      <DashboardRefresh />
      <header className="expanded-topbar">
        <Suspense fallback={<span className="expanded-back" aria-hidden="true" />}>
          <ExpandedPanelBackLink />
        </Suspense>
        <p className="expanded-wordmark">
          <span className="earth-mark" aria-hidden="true" />
          Space Junk
        </p>
      </header>
      <main className="expanded-main">{children}</main>
    </div>
  );
}
