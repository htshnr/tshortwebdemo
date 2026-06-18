import path from "node:path";
import { fileURLToPath } from "node:url";

import { TRAILER_ALIASES } from "./lib/trailer-aliases.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
    ],
  },
  reactCompiler: true,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/covers/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/trailers/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/walkthrough/assets/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: Object.entries(TRAILER_ALIASES).map(
        ([source, destination]) => ({
          source,
          destination,
        })
      ),
      afterFiles: [
        {
          source: "/walkthrough",
          destination: "/walkthrough/index.html",
        },
      ],
      fallback: [],
    };
  },
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
