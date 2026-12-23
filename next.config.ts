import { withSentryConfig } from "@sentry/nextjs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const raizDoProjeto = path.join(__dirname);

const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout.trim() ||
  crypto.randomUUID();

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  additionalPrecacheEntries: [{ url: "/offline", revision }],
});

const nextConfig: NextConfig = {
  // Evita o Next inferir a raiz em /home/supero por causa de outros lockfiles.
  outputFileTracingRoot: raizDoProjeto,
  turbopack: {
    root: raizDoProjeto,
  },
  transpilePackages: [
    "@capacitor/core",
    "@capacitor/app",
    "@capacitor/preferences",
    "@capacitor-firebase/authentication",
    "@capgo/background-geolocation",
  ],
  async headers() {
    return [
      {
        // O nome do arquivo muda junto com o conteúdo (scripts/gerar-fontes.mjs).
        source: "/fontes/:arquivo*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  async rewrites() {
    const regras: Awaited<ReturnType<NonNullable<NextConfig["rewrites"]>>> = [
      {
        source: "/__/auth/:path*",
        destination: "https://rolemoto-bc47f.firebaseapp.com/__/auth/:path*",
      },
      {
        source: "/.well-known/apple-app-site-association",
        destination: "/api/apple-app-site-association",
      },
      // Mesma origem para o canvas poder exportar o mapa no card de compartilhar.
      {
        source: "/tiles/:z/:x/:y",
        destination: "https://tile.openstreetmap.org/:z/:x/:y.png",
      },
    ];

    if (process.env.NEXT_PUBLIC_STORAGE_EMULATOR_HOST) {
      regras.push({
        source: "/v0/:path*",
        destination: `http://127.0.0.1:${process.env.STORAGE_EMULATOR_PROXY_PORT ?? "9199"}/v0/:path*`,
      });
    }

    return regras;
  },
};

export default withSentryConfig(withSerwist(nextConfig), {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "coppi",

  project: "rolemoto-app",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
});
