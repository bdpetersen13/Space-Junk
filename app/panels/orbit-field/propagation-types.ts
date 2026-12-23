import type { CompactRow } from "@/lib/sources/celestrak/compact";
import type { SetId } from "@/lib/sources/celestrak/sets";

export type OrbitPosition = { lat: number; lng: number; altitude: number; speed: number };

export type SetFrame = {
  set: SetId;
  lat: Float32Array;
  lng: Float32Array;
  altKm: Float32Array;
  speed: Float32Array;
  ids: Int32Array;
  failed: number;
};

export type PropagationCommand =
  | { type: "load"; set: SetId; rows: CompactRow[] }
  | { type: "frame"; sets: SetId[]; at: number }
  | { type: "path"; rows: CompactRow[]; at: number };

export type PropagationResult =
  | { type: "frame"; frames: SetFrame[]; at: number; tickMs: number }
  | { type: "path"; paths: { id: number; points: OrbitPosition[] }[] };
