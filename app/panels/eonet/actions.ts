"use server";

import { updateTag } from "next/cache";
import { eonetCacheTag } from "./data";

export async function retryEonet() {
  updateTag(eonetCacheTag);
}
