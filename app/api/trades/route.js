import { cg, isSolanaAddress, jsonError, CoinGeckoError } from "@/lib/server/coingecko";

// One call = one window of at most 30 days (CoinGecko's limit for this endpoint).
// The browser walks the year window by window so it can show progress.
const MAX_PAGES = 10; // 10 x 300 = 3,000 trades per window
const MAX_WINDOW_SECONDS = 30 * 24 * 60 * 60;

export async function GET(request) {
  const { searchParams } = request.nextUrl;
  const address = searchParams.get("address");
  const from = Number(searchParams.get("from"));
  const to = Number(searchParams.get("to"));

  if (!isSolanaAddress(address)) return jsonError("That doesn't look like a Solana wallet address.");
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return jsonError("Bad time window.");
  if (to - from > MAX_WINDOW_SECONDS) return jsonError("Window is longer than 30 days.");

  const trades = [];
  let cursor;
  let truncated = false;

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const json = await cg(
        `/onchain/networks/solana/wallets/${address}/trades`,
        { from, to, per_page: 300, cursor },
        { ttlMs: 10 * 60_000 }
      );
      for (const t of json.data ?? []) {
        const a = t.attributes;
        trades.push({
          id: t.id,
          ts: a.block_timestamp,
          tx: a.tx_hash,
          from: a.from_token_address,
          to: a.to_token_address,
          fromAmount: Number(a.from_token_amount),
          toAmount: Number(a.to_token_amount),
          usd: Number(a.volume_in_usd),
          fromPriceUsd: Number(a.price_from_in_usd),
          toPriceUsd: Number(a.price_to_in_usd),
          dex: a.pool_dex,
          pool: a.pool_address,
        });
      }
      cursor = json.meta?.next_cursor;
      if (!cursor) break;
      if (page === MAX_PAGES - 1) truncated = true;
    }
  } catch (e) {
    const status = e instanceof CoinGeckoError ? e.status : 500;
    return jsonError(status === 404 ? "No trades found for this wallet." : "Couldn't load trades from CoinGecko. Try again in a moment.", status >= 500 ? 502 : status);
  }

  return Response.json({ trades, truncated });
}
