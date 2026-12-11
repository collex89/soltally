import { cg, isSolanaAddress, jsonError } from "@/lib/server/coingecko";

// Today's USD price for each token, from CoinGecko's onchain data.
// null means CoinGecko has no live price (usually no market left).
// A token missing from the reply is unknown, which the client treats differently.
const BATCH = 30;

export async function GET(request) {
  const raw = request.nextUrl.searchParams.get("addresses") || "";
  const addresses = [...new Set(raw.split(",").filter(isSolanaAddress))].slice(0, 600);
  if (!addresses.length) return jsonError("No token addresses given.");

  const prices = {};
  for (let i = 0; i < addresses.length; i += BATCH) {
    const chunk = addresses.slice(i, i + BATCH);
    try {
      const json = await cg(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`, {}, { ttlMs: 5 * 60_000 });
      for (const d of json.data ?? []) {
        const p = Number(d.attributes.price_usd);
        prices[d.attributes.address] = Number.isFinite(p) && p > 0 ? p : null;
      }
    } catch {
      // Leave this chunk unknown; the rest still count.
    }
  }
  return Response.json({ prices, checkedAt: new Date().toISOString() });
}
