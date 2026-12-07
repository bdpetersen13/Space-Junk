"use server";

import { updateTag } from "next/cache";
import { apodCacheTag } from "./data";

export async function retryApod() {
  updateTag(apodCacheTag);
}
