import { cg, jsonError } from "@/lib/server/coingecko";
import { CURRENCIES } from "@/lib/currencies";

// Daily USD -> local currency rates for a year, derived from Bitcoin's daily
// price in both currencies (CoinGecko supports every currency in our list on
// this endpoint). rate = BTC in local / BTC in USD, per UTC day.
export async function GET(request) {
  const { searchParams } = request.nextUrl;
  const currency = (searchParams.get("currency") || "usd").toLowerCase();
  const year = Number(searchParams.get("year"));

  if (!CURRENCIES[currency]) return jsonError("Unsupported currency.");
  if (!Number.isInteger(year) || year < 2021 || year > 2100) return jsonError("Bad year.");

  if (currency === "usd") return Response.json({ currency, rates: {}, flat: 1 });

  // A few days of padding on each side so the first and last days always have a rate.
  const from = `${year - 1}-12-25`;
  const to = `${year + 1}-01-05`;

  try {
    const [usd, local] = await Promise.all([
      cg("/coins/bitcoin/market_chart/range", { vs_currency: "usd", from, to }, { ttlMs: 60 * 60_000 }),
      cg("/coins/bitcoin/market_chart/range", { vs_currency: currency, from, to }, { ttlMs: 60 * 60_000 }),
    ]);
    const usdByDay = new Map(usd.prices.map(([t, p]) => [new Date(t).toISOString().slice(0, 10), p]));
    const rates = {};
    for (const [t, p] of local.prices) {
      const day = new Date(t).toISOString().slice(0, 10);
      const u = usdByDay.get(day);
      if (u) rates[day] = p / u;
    }
    return Response.json({ currency, rates });
  } catch {
    return jsonError("Couldn't load exchange rates from CoinGecko.", 502);
  }
}
