import type { NextConfig } from "next";

const config: NextConfig = {
  turbopack: { root: process.cwd() },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "www.nasa.gov", pathname: "/wp-content/uploads/**" },
      { protocol: "https", hostname: "mars.nasa.gov", pathname: "/**" },
    ],
  },
  // Local fixture servers share a build but each has its own upstream. Keep
  // their ISR responses in process memory so one fixture can't warm another.
  ...(process.env.UPSTREAM_ALLOWLIST !== undefined && { experimental: { isrFlushToDisk: false } }),
};

export default config;
