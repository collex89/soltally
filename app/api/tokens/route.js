import { cg, isSolanaAddress, jsonError } from "@/lib/server/coingecko";

// Names, symbols, logos, and whether CoinGecko lists the token as a coin.
// A token with no coingecko_coin_id is "unlisted": priced only from its DEX pool.
const BATCH = 30;

export async function GET(request) {
  const raw = request.nextUrl.searchParams.get("addresses") || "";
  const addresses = [...new Set(raw.split(",").filter(isSolanaAddress))].slice(0, 600);
  if (!addresses.length) return jsonError("No token addresses given.");

  const out = {};
  for (let i = 0; i < addresses.length; i += BATCH) {
    const chunk = addresses.slice(i, i + BATCH);
    try {
      const json = await cg(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`, {}, { ttlMs: 6 * 60 * 60_000 });
      for (const d of json.data ?? []) {
        const a = d.attributes;
        out[a.address] = {
          name: a.name,
          symbol: a.symbol,
          image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
          listed: Boolean(a.coingecko_coin_id),
        };
      }
    } catch {
      // Missing metadata is cosmetic; the report still works with addresses.
    }
  }
  return Response.json({ tokens: out });
}
