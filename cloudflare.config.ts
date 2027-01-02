import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "banknotes",
    compatibilityDate: "2026-12-17",
    compatibilityFlags: ["global_fetch_strictly_public"],
    entrypoint,
    // One per language, each with a www that only redirects: see src/lib/sites.ts
    domains: [
      "billetesdelola.com",
      "www.billetesdelola.com",
      "banknotesoftheworld.com",
      "www.banknotesoftheworld.com",
    ],
    // Keep both off: these URLs would bypass Cloudflare Access.
    workersDev: false,
    previewUrls: false,
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ id: "c6732702-7d42-4138-93ea-c431db328ec6", name: "banknotes-db" }),
      // Cloudflare Access in front of /admin. Neither value is secret.
      ACCESS_TEAM_DOMAIN: bindings.text("noisy-bush-fbf3.cloudflareaccess.com"),
      ACCESS_AUD: bindings.text("5f0273f99c5fa562b054dcdd970d4cf7de6e3333797c672018f48900ddeb4379"),
      PHOTOS: bindings.r2({ name: "banknotes-photos" }),
      // Portrait drawings. It has no local version: `npm run dev` calls the real service.
      AI: bindings.ai({ dev: { remote: true } }),
      // Previews of shared banknotes. The local version cannot draw, so this is the real one too.
      IMAGES: bindings.images({ dev: { remote: true } }),
      // The value is set with `cf workers secrets update`, and in .dev.vars for local use
      ANTHROPIC_API_KEY: bindings.secret(),
    },
    // Exchange rates, once a day (UTC). The API publishes new ones just after midnight.
    triggers: [triggers.scheduled({ schedule: "17 3 * * *" })],
    observability: { enabled: true },
  },
});
