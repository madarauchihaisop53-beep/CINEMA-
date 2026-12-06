import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standard fetch-caching semantics (explicit `next: { revalidate }` per fetch).
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // TMDb image CDN — posters, backdrops, stills, profiles.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
    ],
    // Smart TV browsers are slow at decoding huge images; keep sizes sane.
    deviceSizes: [360, 480, 640, 750, 828, 1080, 1280],
    imageSizes: [92, 154, 185, 300, 342, 500, 780],
  },
};

export default nextConfig;
