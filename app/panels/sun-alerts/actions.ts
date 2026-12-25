"use server";

import { updateTag } from "next/cache";
import { alertsTag } from "@/lib/server/sources/swpc-conditions";

export async function retryAlerts() {
  updateTag(alertsTag);
}
