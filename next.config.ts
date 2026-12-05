import os from "node:os";
import type { NextConfig } from "next";

function getLanDevOrigins(): string[] {
  const origins = new Set<string>(["127.0.0.1", "*.local"]);
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === "IPv4" && !info.internal) {
        origins.add(info.address);
      }
    }
  }
  return Array.from(origins);
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: getLanDevOrigins(),
  experimental: {
    turbopackPluginRuntimeStrategy: "workerThreads",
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
