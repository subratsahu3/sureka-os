import type { NextConfig } from "next";

const isGithubPages = process.env.GITHUB_PAGES === "true";
const pagesBasePath = isGithubPages
  ? process.env.GITHUB_PAGES_BASE_PATH ?? "/sureka-os"
  : "";

const nextConfig: NextConfig = {
  devIndicators: false,
  ...(isGithubPages
    ? {
        output: "export",
        trailingSlash: true,
        basePath: pagesBasePath,
        images: { unoptimized: true },
        env: {
          NEXT_PUBLIC_BASE_PATH: pagesBasePath,
          NEXT_PUBLIC_STATIC_EXPORT: "1",
        },
      }
    : {
        cacheComponents: true,
        partialPrefetching: true,
      }),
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
