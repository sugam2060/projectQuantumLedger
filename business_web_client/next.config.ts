import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    serverActions: {
      // Business-document uploads (up to 3 files x 10 MB) are posted as Server Action FormData.
      // The limit is per request body for every Server Action, so keep per-file checks in the actions.
      bodySizeLimit: "32mb",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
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
