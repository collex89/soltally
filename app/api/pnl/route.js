import { cg, isSolanaAddress, jsonError } from "@/lib/server/coingecko";

// Lifetime wallet PnL from CoinGecko. We use it two ways:
// 1. average buy price per token, as the cost basis for tokens bought before the
//    selected year (clearly labelled in the report);
// 2. a cross-check figure shown next to our own year calculation.
export async function GET(request) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isSolanaAddress(address)) return jsonError("That doesn't look like a Solana wallet address.");

  const avgBuyUsd = {};
  let totals = null;
  try {
    for (let page = 1; page <= 5; page++) {
      const json = await cg(
        `/onchain/wallets/${address}/pnl`,
        { networks: "solana", per_page: 300, page, sort: "total_buy_usd_desc" },
        { ttlMs: 10 * 60_000 }
      );
      const a = json.data?.attributes;
      if (!a) break;
      if (!totals) {
        totals = {
          realizedUsd: Number(a.total_realized_pnl_usd),
          unrealizedUsd: Number(a.total_unrealized_pnl_usd),
          tokens: a.total_tokens,
        };
      }
      const stats = a.token_stats ?? [];
      for (const s of stats) {
        const p = Number(s.average_buy_price_usd);
        if (p > 0) avgBuyUsd[s.address] = p;
      }
      if (stats.length < 300) break;
    }
  } catch {
    return Response.json({ avgBuyUsd, totals, unavailable: true });
  }
  return Response.json({ avgBuyUsd, totals });
}
