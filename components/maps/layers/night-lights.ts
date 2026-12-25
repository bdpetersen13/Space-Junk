import { addProtocol } from "maplibre-gl";
import { blackMarbleDate, gibsRaster } from "@/lib/sources/gibs/tiles";
import { subsolarPoint } from "@/lib/sources/solar/terminator";
import { maskNightTile } from "./night-mask";

const protocol = "earth-night";
let installed = false;

export function nightLightsTile(base: string, minute: number) {
  const providerTile = gibsRaster(base, "night", blackMarbleDate).tiles[0];
  return `${protocol}://tile/${minute}/{z}/{y}/{x}?tile=${encodeURIComponent(providerTile)}`;
}

export function enableNightLightsProtocol(base: string) {
  if (installed) return;
  const providerTemplate = gibsRaster(base, "night", blackMarbleDate).tiles[0];
  addProtocol(protocol, async ({ url }, { signal }) => {
    const request = new URL(url);
    const [minute, z, y, x] = request.pathname.slice(1).split("/").map(Number);
    const template = request.searchParams.get("tile");
    if (!template || template !== providerTemplate || ![minute, z, y, x].every(Number.isSafeInteger) ||
        z < 0 || z > 8 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) {
      throw new Error("Invalid Black Marble tile");
    }

    const tile = template.replace("{z}", String(z)).replace("{y}", String(y)).replace("{x}", String(x));
    const response = await fetch(tile, { signal });
    if (!response.ok) throw new Error(`NASA GIBS tile returned HTTP ${response.status}.`);
    const bitmap = await createImageBitmap(await response.blob());
    try {
      signal.throwIfAborted();
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Night lights require a 2D canvas.");
      context.drawImage(bitmap, 0, 0);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      maskNightTile(image, { z, y, x }, subsolarPoint(new Date(minute * 60_000)));
      context.putImageData(image, 0, 0);
      return { data: await createImageBitmap(canvas) };
    } finally {
      bitmap.close();
    }
  });
  installed = true;
}
