import type { Map, StyleSpecification } from "maplibre-gl";

export type MapLayer = { id: string; add(map: Map): void; remove(map: Map): void };
export type LayerStyle = Pick<StyleSpecification, "sources" | "layers">;

export function styleLayer(id: string, { sources, layers }: LayerStyle): MapLayer {
  return {
    id,
    add(map) {
      for (const [id, source] of Object.entries(sources)) map.addSource(id, source);
      for (const layer of layers) map.addLayer(layer);
    },
    remove(map) {
      for (const layer of [...layers].reverse()) {
        if (map.getLayer(layer.id)) map.removeLayer(layer.id);
      }
      for (const id of Object.keys(sources)) {
        if (map.getSource(id)) map.removeSource(id);
      }
    },
  };
}
