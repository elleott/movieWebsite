import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "local-marquee",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-29",
    domains: ["marquee.ellemott.studio"],
    // Opt in to workers.dev Preview URLs (off by default since 2025). The
    // production workers.dev route stays disabled; only previews get a URL.
    previewUrls: true,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv(),
    },
  }),
});
