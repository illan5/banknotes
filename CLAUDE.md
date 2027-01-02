# Banknotes

Small personal website showing a collection of world banknotes, in two languages. Very few
visitors: keep it simple, no scaling work. Answer Jose in Spanish.

- Roadmap and current status: `docs/PLAN.md`. Read it first and tick items when done.
- Visual and behaviour reference: `design/mock/` (plain HTML/JS). Reuse its look and
  its crop logic (`homography`, `cropPhoto` in `app.js`), rewritten as TypeScript.
  Its banknotes, names and rates are sample data. Never deploy that folder.

# Stack
- Astro 7 (SSR) on a Cloudflare Worker, D1 (SQLite), R2 (photos), Cloudflare Access (admin).
- Use the `cf` CLI and `cloudflare.config.ts`. NOT `wrangler` or `wrangler.jsonc`.
- `cf` is recent: check `npx cf <command> --help` or the docs instead of guessing.
- Bindings: `import { env } from "cloudflare:workers"`.

# Conventions
- All code, comments, file names, routes, DB tables/columns and commits in English.
- UI text never hardcoded: `src/i18n/es.json` and `en.json`. A missing English text shows in Spanish.
- Spanish: billetesdelola.com, "Lola's collection", in the first person. English: banknotesoftheworld.com,
  "the collection", never Lola's: its texts are not translations of hers, and can differ.
- Each language has its own domain with the same paths (`src/lib/sites.ts`), no URL prefix. Pages take
  the language from `Astro.locals.i18n`. `/admin` is only in Spanish and on billetesdelola.com: the
  English domain redirects there, and answers 404 to writes. English in development: http://en.localhost:4321
- Names: Worker `banknotes`, D1 `banknotes-db`, R2 `banknotes-photos`.
  Bindings `DB`, `PHOTOS`, `AI`, `IMAGES`, `ANTHROPIC_API_KEY`.
- Routes: `/`, `/banknotes/[id]`, `/banknotes/[id]/share.jpg`, `/currencies`, `/currencies/[code]`, `/friends`, `/about`, `/invite`, `/admin`,
  `/admin/api/*`, `/photos/[...key]`.

# Data
- `currencies`: code, is_active
- `currency_translations`: currency_code, locale, name, countries
- `currency_countries`: currency_code, country_code, position
- `site_texts`: key, locale, text. The about page as written in `/admin/about`; a missing row shows
  the one in `src/i18n`
- `friends`: id, name (who brought each banknote; the full name is private, admin only),
  display_name (what the public pages show; NULL means the full name), photo_key (the
  public copy), original_key and drawing_key (private), shows_original, pending_photo_key and
  pending_drawing_key (private until an admin approves them), invite_hash, invite_expires_at.
  `is_owner` marks Lola, whose photo is always the portrait of the about page.
  In English that page also shows the friend of the oldest banknote: Jose.
  Every uploaded portrait becomes an engraving (Workers AI, `src/lib/drawing.ts`). Only an admin
  can publish the original instead, and the upload page must keep saying so
- `banknotes`: id, currency_code, country_code, denomination, year, serial_number, friend_id,
  front_photo_key, back_photo_key, status (draft | published), created_at.
  `serial_number` is text as printed, read by the AI or typed, NULL when not known.
  `year` is when that design was put into circulation in its country, never a year printed
  on the note. `created_at` is when it was added to the collection: set once, never edited.
  Currency, value and year identify a banknote: the same value of another year is another
  version. Saving one that already exists asks to keep both, replace it or discard it. This is
  checked in `/admin/api/banknotes`, never with a unique index: some are different banknotes, like
  the 5 pounds of England and of Scotland
- `banknote_translations`: banknote_id, locale, description. Without an English one, the Spanish shows
- `exchange_rates`: currency_code, units_per_eur, rate_date, is_fixed
- Active currencies come from the official ISO 4217 list, without metals, funds or
  test codes. The list in `design/mock/app.js` was typed by hand: verify it.

# Grouping and stats
- Home groups published banknotes by `currency_code`: one = single note, several = pile.
- Grouping and stats are queries, never stored. Stats count distinct ACTIVE currencies.
  Historical ones (e.g. BGN) are shown but not counted.
- Newest banknotes first, by `created_at`. The total value in euros is private: only in `/admin`.

# Exchange rates
- Daily Cron Trigger fetches https://open.er-api.com/v6/latest/EUR.
- On failure keep the previous rates. Never overwrite `is_fixed` rows.
- EUR value = denomination / units_per_eur, computed on read. No rate: hide it.
- Always show the rate date and a link to ExchangeRate-API (required attribution).

# Visual style
- Full-page plain wooden table with banknotes on it. No cards or panels; only form
  fields and collected currency rows get a light tint.
- Banknotes: transparent WebP, CSS drop-shadow, small rotation derived from the id.
- `/admin` uses the same wooden table, with scissors and glue lying at the top to tell it apart.
- Mobile first. Respect `prefers-reduced-motion`. Text contrast at least 4.5:1.

# Security (non-negotiable)
- Everything admin lives under `/admin`, API included, behind Cloudflare Access.
- Middleware also verifies the Access JWT on every `/admin` request: signature,
  issuer, `aud` and expiry. Fail closed if anything is missing.
- Check `Origin` on writes. Validate every field, and image type and size, on the server.
- Keep `workersDev` and `previewUrls` off.
- `ANTHROPIC_API_KEY` is a Worker secret, read only on the server, never logged.
- Never read, print or commit `.dev.vars`, `.env*` or `.secrets*`.
- R2 stays private. `/photos/` serves only keys under `public/`; originals go in `private/`.
- Strip EXIF (photos may carry GPS): re-encode through canvas in the browser.
- AI output is untrusted: validate it, use it as a draft, never publish automatically.

# Working with Jose
- One phase at a time. Show a plan before writing code.
- Ask before running anything that touches production: `cf deploy`, or
  `cf d1 migrations apply` WITHOUT `--local` (it targets the REMOTE database by default).
- Releases: describe changes in `CHANGELOG.md`, then follow "Release and deploy" in `README.md`.
- Before saying a phase is done: run `npx tsc --noEmit` and `npm run build`.
