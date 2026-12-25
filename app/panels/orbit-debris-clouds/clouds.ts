export const clouds = {
  "fengyun-1c-debris": {
    name: "Fengyun-1C", date: "2007-01-11", parentId: 25730,
    story: "China destroyed its own Fengyun-1C weather satellite in an anti-satellite test.",
  },
  "iridium-33-debris": {
    name: "Iridium 33", date: "2009-02-10", parentId: 24946,
    story: "Iridium 33 collided with the defunct Russian satellite Cosmos 2251 in the first accidental collision between two intact satellites.",
  },
  "cosmos-2251-debris": {
    name: "Cosmos 2251", date: "2009-02-10", parentId: 22675,
    story: "The defunct Cosmos 2251 collided with Iridium 33. Fragments from both satellites form separate debris clouds.",
  },
  "cosmos-1408-debris": {
    name: "Cosmos 1408", date: "2021-11-15", parentId: null,
    story: "Russia destroyed its defunct Cosmos 1408 satellite in an anti-satellite test.",
  },
} as const;

export const cloudIds = Object.keys(clouds) as (keyof typeof clouds)[];
