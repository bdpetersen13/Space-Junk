"use server";

import { retrySource } from "@/lib/server/retry-source";
import {
  exoplanetTags,
  getExoplanetMethods,
  getExoplanetTotal,
  getExoplanetYears,
} from "@/lib/server/sources/exoplanets";

export async function retryExoplanets() {
  await Promise.all([
    retrySource(exoplanetTags.total, () => getExoplanetTotal(false)),
    retrySource(exoplanetTags.methods, () => getExoplanetMethods(false)),
    retrySource(exoplanetTags.years, () => getExoplanetYears(false)),
  ]);
}
