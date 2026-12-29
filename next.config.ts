import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingExcludes: {
    "/*": ["./data/**/*"],
    "next-server": ["./data/**/*"],
  },
  outputFileTracingIncludes: {
    "/cv/*/pdf": ["./scripts/cv-sandbox.ps1", "./scripts/cv-sandbox.cs"],
    "/api/pdfjs/*": [
      "./node_modules/pdfjs-dist/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/cmaps/**/*",
      "./node_modules/pdfjs-dist/standard_fonts/**/*",
      "./node_modules/pdfjs-dist/wasm/**/*",
      "./node_modules/pdfjs-dist/web/images/**/*",
    ],
  },
  experimental: {
    agentUpgrade: false,
  },
};

export default config;
