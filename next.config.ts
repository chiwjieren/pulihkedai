import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Dev only: let phones on the LAN and the cloudflared tunnel load dev assets / HMR.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.trycloudflare.com"],
  experimental: {
    // Loader subprocess sockets are blocked on some demo/agent machines.
    // Node 22 supports this without the newer Node worker-teardown fallback.
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  // Native binaries / node-only libs used by src/core: keep them out of the bundle.
  serverExternalPackages: ["ffmpeg-static", "exifr", "grammy"],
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
