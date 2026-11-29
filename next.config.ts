import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow browser/automation on 127.0.0.1 (Next defaults to localhost only).
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Disabled while debugging client hydration hang (pages stuck on loading).
  // Re-enable once offline/PPR behavior is verified in this Next version.
  // cacheComponents: true,
  // partialPrefetching: true,
  // experimental: { useCache: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
