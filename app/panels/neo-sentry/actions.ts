"use server";

import { updateTag } from "next/cache";
import { JPL_SENTRY_TAG } from "@/lib/server/sources/jpl-ssd";

export async function retrySentry() {
  updateTag(JPL_SENTRY_TAG);
}
