import * as entrypoint from "@astrojs/cloudflare/entrypoints/server" with { type: "cf-worker" };
import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "banknotes",
    compatibilityDate: "2026-12-17",
    compatibilityFlags: ["global_fetch_strictly_public"],
    entrypoint,
    // Phase 1: uncomment with the real domain before the first deploy.
    // domains: ["example.com"],
    // Keep both off: these URLs would bypass Cloudflare Access.
    workersDev: false,
    previewUrls: false,
    env: {
      ASSETS: bindings.assets(),
      // Phase 1: uncomment after creating the database and the bucket.
      // DB: bindings.d1({ id: "DATABASE_ID", name: "banknotes-db" }),
      // PHOTOS: bindings.r2({ name: "banknotes-photos" }),
    },
    observability: { enabled: true },
  },
});
