"use server";

import { updateTag } from "next/cache";
import { issCacheTag } from "./data";

export async function retryIss() {
  updateTag(issCacheTag);
}
