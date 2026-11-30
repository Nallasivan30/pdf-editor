import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "sharp",
    "tesseract.js",
    "bullmq",
    "ioredis",
    "@prisma/client",
    "exceljs",
    "pptxgenjs",
    "docx",
  ],
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  turbopack: {
    resolveAlias: {
      canvas: "./src/lib/empty-canvas.ts",
    },
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
