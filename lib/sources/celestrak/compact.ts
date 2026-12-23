import type { SetId } from "./sets";

export type OrbitClass = "station" | "payload" | "rocket-body" | "debris" | "unknown";

export const compactColumns = ["id", "name", "intdes", "class", "epoch", "n", "e", "i", "raan", "argp", "m", "bstar", "ndot", "nddot"] as const;

export type CompactRow = [
  id: number, name: string, intdes: string, orbitClass: OrbitClass, epoch: string,
  meanMotion: number, eccentricity: number, inclination: number, raan: number,
  argumentOfPericenter: number, meanAnomaly: number, bstar: number,
  meanMotionDot: number, meanMotionDdot: number,
];

export type OrbitResponseError = {
  status: "error";
  kind: "http" | "request" | "parse" | "schema";
  detail: string;
  nextAttemptAt: string;
  httpStatus?: number;
  permanent?: boolean;
};

type SetStamp = { set: SetId; source: "CelesTrak GP"; retrievedAt: string };

export type ElementsResponse = (SetStamp & {
  status: "ready";
  newestEpoch: string;
  count: number;
  dropped: number;
  columns: typeof compactColumns;
  rows: CompactRow[];
}) | (SetStamp & { status: "empty"; count: 0 }) | OrbitResponseError;
