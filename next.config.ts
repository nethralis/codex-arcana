import type { NextConfig } from "next";

/**
 * Cache Components is intentionally disabled: virtually every route in this app
 * is per-user and authenticated through Supabase cookies, so we use the
 * request-time (dynamic) rendering model. Revisit when public, cacheable pages
 * (e.g. a public SRD compendium) are added.
 */
const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "127.0.0.1", port: "54321", pathname: "/storage/v1/object/public/**" },
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      { protocol: "https", hostname: "db.codexarcana.online", pathname: "/storage/v1/object/public/**" },
    ],
  },
};

export default nextConfig;
