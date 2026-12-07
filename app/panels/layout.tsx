import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh.client";
import { ObservatoryBackground } from "@/components/dashboard/observatory-background";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";

export default function ExpandedPanelsLayout({ children }: { children: ReactNode }) {
  const backLabel = (
    <>
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7 3-5 5 5 5M2 8h12" />
      </svg>
      Back to dashboard
    </>
  );

  return (
    <div className="expanded-dashboard">
      <ObservatoryBackground />
      <DashboardRefresh />
      <header className="expanded-topbar">
        <Suspense fallback={<Link href="/" className="expanded-back">{backLabel}</Link>}>
          <PanelViewLink href="/" className="expanded-back">{backLabel}</PanelViewLink>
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
