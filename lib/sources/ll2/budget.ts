export type Ll2EndpointKey =
  | "upcoming10"
  | "nextDetailed"
  | "previous10"
  | "events10"
  | "stations"
  | "astronautsInSpace";

export type Ll2EndpointSpec = {
  path: string;
  tag: string;
  revalidate: number;
};

export const ll2Endpoints: Record<Ll2EndpointKey, Ll2EndpointSpec> = {
  upcoming10: {
    path: "launches/upcoming/?limit=10",
    tag: "ll2-upcoming-10",
    revalidate: 1_800,
  },
  nextDetailed: {
    path: "launches/upcoming/?limit=1&mode=detailed",
    tag: "ll2-next-detailed",
    revalidate: 1_800,
  },
  previous10: {
    path: "launches/previous/?limit=10",
    tag: "ll2-previous-10",
    revalidate: 3_600,
  },
  events10: {
    path: "events/upcoming/?limit=10",
    tag: "ll2-events-upcoming",
    revalidate: 3_600,
  },
  stations: {
    path: "space_stations/?status__ids=1&mode=detailed",
    tag: "ll2-stations-active",
    revalidate: 3_600,
  },
  astronautsInSpace: {
    path: "astronauts/?in_space=true&limit=30&mode=list",
    tag: "ll2-astronauts-in-space",
    revalidate: 3_600,
  },
} as const;

export const LL2_MAX_REQUESTS_PER_HOUR = 8;

export function computeLl2HourlyRequests(
  endpoints: Record<string, Pick<Ll2EndpointSpec, "revalidate">> = ll2Endpoints,
): number {
  return Object.values(endpoints).reduce((sum, spec) => sum + 3_600 / spec.revalidate, 0);
}
