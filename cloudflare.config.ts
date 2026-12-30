import * as entrypoint from "@astrojs/cloudflare/entrypoints/server" with { type: "cf-worker" };
import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "banknotes",
    compatibilityDate: "2026-12-17",
    compatibilityFlags: ["global_fetch_strictly_public"],
    entrypoint,
    domains: ["billetesdelola.com"],
    // Keep both off: these URLs would bypass Cloudflare Access.
    workersDev: false,
    previewUrls: false,
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ id: "c6732702-7d42-4138-93ea-c431db328ec6", name: "banknotes-db" }),
      PHOTOS: bindings.r2({ name: "banknotes-photos" }),
    },
    observability: { enabled: true },
  },
});
