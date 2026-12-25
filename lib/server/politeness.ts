type ProviderPolicy = {
  minRevalidate: number;
  defaultTimeoutMs: number;
  stopOnError: boolean;
};

const celestrak = { minRevalidate: 7_200, defaultTimeoutMs: 20_000, stopOnError: true };

export const providerPolicies = {
  celestrak,
  "celestrak-socrates": { ...celestrak, minRevalidate: 50_400 },
  "celestrak-satcat": { ...celestrak, minRevalidate: 86_400 },
  ll2: { minRevalidate: 1_800, defaultTimeoutMs: 8_000, stopOnError: true },
  swpc: { minRevalidate: 60, defaultTimeoutMs: 8_000, stopOnError: false },
  "jpl-ssd": { minRevalidate: 3_600, defaultTimeoutMs: 8_000, stopOnError: false },
  donki: { minRevalidate: 300, defaultTimeoutMs: 8_000, stopOnError: false },
  dsn: { minRevalidate: 30, defaultTimeoutMs: 8_000, stopOnError: false },
  horizons: { minRevalidate: 86_400, defaultTimeoutMs: 20_000, stopOnError: false },
  exoplanets: { minRevalidate: 86_400, defaultTimeoutMs: 8_000, stopOnError: false },
  usgs: { minRevalidate: 300, defaultTimeoutMs: 8_000, stopOnError: false },
  gdacs: { minRevalidate: 900, defaultTimeoutMs: 8_000, stopOnError: false },
  nhc: { minRevalidate: 900, defaultTimeoutMs: 8_000, stopOnError: false },
  "gibs-capabilities": { minRevalidate: 86_400, defaultTimeoutMs: 20_000, stopOnError: false },
  gml: { minRevalidate: 43_200, defaultTimeoutMs: 8_000, stopOnError: false },
  gistemp: { minRevalidate: 86_400, defaultTimeoutMs: 8_000, stopOnError: false },
  nsidc: { minRevalidate: 43_200, defaultTimeoutMs: 20_000, stopOnError: false },
  epic: { minRevalidate: 3_600, defaultTimeoutMs: 8_000, stopOnError: false },
  "mars-raw": { minRevalidate: 3_600, defaultTimeoutMs: 20_000, stopOnError: false },
} satisfies Record<string, ProviderPolicy>;

export type Provider = keyof typeof providerPolicies;
