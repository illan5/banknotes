const RATES_URL = "https://open.er-api.com/v6/latest/EUR";
const MIN_RATES = 100; // the API returns over 160; far fewer means a broken answer

export interface DailyRates {
  date: string;
  rates: Record<string, number>;
}

// Checks the answer of the API and throws if it cannot be trusted
export function parseRates(payload: unknown): DailyRates {
  const { result, base_code, time_last_update_unix, rates } = (payload ?? {}) as Record<
    string,
    unknown
  >;
  if (result !== "success" || base_code !== "EUR") throw new Error("Unexpected rates response");
  if (typeof time_last_update_unix !== "number" || !(time_last_update_unix > 0)) {
    throw new Error("Rates response without a valid date");
  }
  if (typeof rates !== "object" || rates === null) throw new Error("Rates response without rates");

  const valid = Object.entries(rates).filter(
    ([code, rate]) =>
      /^[A-Z]{3}$/.test(code) && typeof rate === "number" && Number.isFinite(rate) && rate > 0,
  );
  if (valid.length < MIN_RATES) throw new Error(`Only ${valid.length} valid rates received`);

  return {
    date: new Date(time_last_update_unix * 1000).toISOString().slice(0, 10),
    rates: Object.fromEntries(valid),
  };
}

// Any failure throws before writing, so the previous rates stay in place
export async function updateExchangeRates(db: D1Database): Promise<void> {
  const response = await fetch(RATES_URL, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Rates request failed with status ${response.status}`);
  const { date, rates } = parseRates(await response.json());

  // A single statement, so it is all or nothing. Fixed rates are never touched.
  const { meta } = await db
    .prepare(
      `INSERT INTO exchange_rates (currency_code, units_per_eur, rate_date)
       SELECT c.code, daily.value, ?2
       FROM json_each(?1) AS daily
       JOIN currencies c ON c.code = daily.key
       WHERE true
       ON CONFLICT (currency_code) DO UPDATE
       SET units_per_eur = excluded.units_per_eur, rate_date = excluded.rate_date
       WHERE is_fixed = 0`,
    )
    .bind(JSON.stringify(rates), date)
    .run();
  console.log(`Exchange rates of ${date}: ${meta.changes} currencies updated`);
}
