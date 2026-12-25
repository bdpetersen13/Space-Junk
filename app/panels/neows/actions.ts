"use server";

import { updateTag } from "next/cache";
import { neoCacheTags } from "./data";

export async function retryNeo() {
  for (const tag of neoCacheTags) {
    updateTag(tag);
  }
}
