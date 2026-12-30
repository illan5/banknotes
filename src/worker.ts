import { handle } from "@astrojs/cloudflare/handler";
import { updateExchangeRates } from "./lib/exchange-rates";

export default {
  fetch: handle,
  // Daily Cron Trigger, set in cloudflare.config.ts
  async scheduled(_controller, env) {
    await updateExchangeRates(env.DB);
  },
} satisfies ExportedHandler<Env>;
