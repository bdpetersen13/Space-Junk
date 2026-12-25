"use server";

import { updateTag } from "next/cache";
import { cycleTag, regionsTag } from "@/lib/server/sources/swpc-conditions";

export async function retrySolarCycle() {
  updateTag(cycleTag);
}

export async function retrySolarRegions() {
  updateTag(regionsTag);
}
