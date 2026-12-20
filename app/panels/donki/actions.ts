"use server";

import { updateTag } from "next/cache";
import { gstCacheTag } from "./data";

export async function retryGst() {
  updateTag(gstCacheTag);
}
