"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function DashboardRefresh() {
  const router = useRouter();

  useEffect(() => {
    let timer: number | undefined;

    function syncRefresh() {
      window.clearInterval(timer);
      if (document.visibilityState === "visible") {
        timer = window.setInterval(() => router.refresh(), 30_000);
      }
    }

    syncRefresh();
    document.addEventListener("visibilitychange", syncRefresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", syncRefresh);
    };
  }, [router]);

  return null;
}
