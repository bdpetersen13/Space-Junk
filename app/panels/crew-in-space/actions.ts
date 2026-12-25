"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getAstronautsInSpace, getStations } from "@/lib/server/sources/ll2";
import { ll2Endpoints } from "@/lib/sources/ll2/budget";

export async function retryStations() {
  await retrySource(ll2Endpoints.stations.tag, () => getStations(false));
}

export async function retryAstronauts() {
  await retrySource(ll2Endpoints.astronautsInSpace.tag, () => getAstronautsInSpace(false));
}

export async function retryCrewAll() {
  await Promise.all([retryStations(), retryAstronauts()]);
}
