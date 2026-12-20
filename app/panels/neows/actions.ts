"use server";

import { updateTag } from "next/cache";
import { neoCacheTag } from "./data";

export async function retryNeo() {
  updateTag(neoCacheTag);
}
