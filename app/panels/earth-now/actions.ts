"use server";

import { retryEonet } from "@/app/panels/eonet/actions";
import { retryOvation } from "@/app/panels/sun-aurora/actions";
import { retrySource } from "@/lib/server/retry-source";
import { getGdacs, gdacsTag } from "@/lib/server/sources/gdacs";
import { getGibsLayerDates, gibsCacheTag } from "@/lib/server/sources/gibs";
import { getNhcStorms, nhcTag } from "@/lib/server/sources/nhc";
import { getQuakes, usgsTags } from "@/lib/server/sources/usgs";

export async function retryEarthLayer(form: FormData) {
  switch (form.get("source")) {
    case "gibs": await retrySource(gibsCacheTag, () => getGibsLayerDates(false)); break;
    case "eonet": await retryEonet(); break;
    case "usgs": await retrySource(usgsTags["4.5_day"], () => getQuakes("4.5_day", false)); break;
    case "gdacs": await retrySource(gdacsTag, () => getGdacs(false)); break;
    case "nhc": await retrySource(nhcTag, () => getNhcStorms(false)); break;
    case "ovation": await retryOvation(); break;
  }
}
