import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Embedded Postgres used for local analytics when DATABASE_URL isn't set; loads its own WebAssembly.
  serverExternalPackages: ["@electric-sql/pglite"],
  partialPrefetching: true,
  // Hide the dev terminal line that prints each server action's arguments (e.g. "ƒ adminLogin({}, {})").
  logging: {
    serverFunctions: false,
  },
  experimental: {
    agentUpgrade: "security",
  },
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
