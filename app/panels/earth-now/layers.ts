export const layerIds = ["truecolor", "night", "terminator", "eonet", "quakes", "gdacs", "cyclones", "aurora", "imerg", "labels"] as const;
export type EarthLayer = (typeof layerIds)[number];

export const defaultLayers: readonly EarthLayer[] = ["truecolor", "night", "terminator", "eonet", "quakes"];
export const rasterLayers: readonly EarthLayer[] = ["truecolor", "night", "imerg", "labels"];
const optionalRasters: readonly EarthLayer[] = ["imerg", "labels"];

function isEarthLayer(value: string): value is EarthLayer {
  return (layerIds as readonly string[]).includes(value);
}

export function setEarthLayer(selection: readonly EarthLayer[], layer: EarthLayer, visible: boolean) {
  if (selection.includes(layer) === visible) return { selection: [...selection], dropped: undefined };
  if (!visible) return { selection: selection.filter((enabled) => enabled !== layer), dropped: undefined };

  const next = [...selection, layer];
  const tooManyRasters = next.filter((enabled) => rasterLayers.includes(enabled)).length > 3;
  const dropped = tooManyRasters ? selection.find((enabled) => optionalRasters.includes(enabled)) : undefined;
  return { selection: dropped ? next.filter((enabled) => enabled !== dropped) : next, dropped };
}

export function parseEarthLayers(value: string | null): EarthLayer[] {
  if (value === null) return [...defaultLayers];
  let selection: EarthLayer[] = [];
  for (const id of value.split(",")) {
    if (isEarthLayer(id)) selection = setEarthLayer(selection, id, true).selection;
  }
  return selection;
}
