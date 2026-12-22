"use server";

import { updateTag } from "next/cache";
import { rtswMagTag, rtswWindTag } from "@/lib/server/sources/swpc-conditions";

export async function retryWind() {
  updateTag(rtswWindTag);
}

export async function retryMagneticField() {
  updateTag(rtswMagTag);
}

export async function retryActiveSource() {
  updateTag(rtswWindTag);
  updateTag(rtswMagTag);
}
