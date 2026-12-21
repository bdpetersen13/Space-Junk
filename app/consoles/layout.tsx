import { connection } from "next/server";
import type { ReactNode } from "react";
import { ConsoleNav } from "@/components/console/console-nav";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh.client";
import { ObservatoryBackground } from "@/components/dashboard/observatory-background";

export default async function ConsolesLayout({ children }: { children: ReactNode }) {
  await connection();
  return (
    <div className="dashboard">
      <ObservatoryBackground />
      <DashboardRefresh />
      <DashboardHeader now={new Date()} navigation={<ConsoleNav />} wordmarkHeading={false} />
      {children}
    </div>
  );
}
