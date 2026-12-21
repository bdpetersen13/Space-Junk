export type ConsoleDefinition = {
  slug: string;
  name: string;
  descriptor: string;
  patch: string;
  shipped: boolean;
};

export const consoles = [
  { slug: "sun", name: "Sun", descriptor: "Space weather from the Sun to Earth",
    patch: "/assets/mission-patches/space-weather.webp", shipped: false },
  { slug: "orbit", name: "Orbit", descriptor: "Everything we track around Earth",
    patch: "/assets/mission-patches/orbit.webp", shipped: false },
  { slug: "earth", name: "Earth", descriptor: "The planet today",
    patch: "/assets/mission-patches/earth-events.webp", shipped: false },
  { slug: "launches-crew", name: "Launches & Crew", descriptor: "Who's going up, and who's up there",
    patch: "/assets/mission-patches/launches-crew.webp", shipped: false },
  { slug: "deep-space", name: "Deep Space", descriptor: "Who's out there, how far, and what they see",
    patch: "/assets/mission-patches/deep-space.webp", shipped: false },
  { slug: "near-earth", name: "Near-Earth", descriptor: "What passes close, and what's being watched",
    patch: "/assets/mission-patches/near-earth-objects.webp", shipped: false },
  { slug: "sky", name: "Sky", descriptor: "What you can see from where you are",
    patch: "/assets/mission-patches/sky.webp", shipped: false },
] as const satisfies readonly ConsoleDefinition[];
