import { cg, isSolanaAddress, jsonError } from "@/lib/server/coingecko";

// Tokens the wallet still holds today, with what they cost and what they're
// worth now, so the report can point out dead tokens (a loss you can realise)
// and empty token accounts (rent SOL you can reclaim).
//
// Balances come from Solana RPC (both token programs). Prices, names and logos
// come from CoinGecko onchain data. Cost is the held amount times CoinGecko's
// lifetime average buy price for that token in this wallet.

const RPC = process.env.SOLANA_RPC || process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.mainnet-beta.solana.com";
const TOKEN_PROGRAMS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];
const SKIP = new Set([
  "So11111111111111111111111111111111111111112", // wrapped SOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
]);
const BATCH = 30;
// "Down hard": worth under 10% of what it cost, and under $1 in all.
const DOWN_SHARE = 0.1;
const DOWN_MAX_USD = 1;

async function tokenAccounts(owner, programId) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTokenAccountsByOwner",
      params: [owner, { programId }, { encoding: "jsonParsed", commitment: "confirmed" }],
    }),
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(json.error?.message || `RPC ${res.status}`);
  return json.result.value.map((v) => {
    const info = v.account.data.parsed.info;
    return {
      account: v.pubkey,
      program: programId,
      mint: info.mint,
      amountRaw: info.tokenAmount.amount,
      decimals: info.tokenAmount.decimals,
      amount: Number(info.tokenAmount.uiAmountString),
      rentLamports: v.account.lamports,
      frozen: info.state === "frozen",
      // Token-2022 accounts holding withheld transfer fees can't be closed.
      blocked: (info.extensions || []).some((e) => e.extension === "transferFeeAmount" && Number(e.state?.withheldAmount) > 0),
    };
  });
}

export async function GET(request) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isSolanaAddress(address)) return jsonError("That doesn't look like a Solana wallet address.");

  let accounts;
  try {
    accounts = (await Promise.all(TOKEN_PROGRAMS.map((p) => tokenAccounts(address, p)))).flat();
  } catch {
    return jsonError("Couldn't read this wallet's token accounts from Solana. Try again in a moment.", 502);
  }
  accounts = accounts.filter((a) => !SKIP.has(a.mint));

  // Average buy price per token in this wallet (lifetime).
  const avgBuy = {};
  try {
    for (let page = 1; page <= 5; page++) {
      const json = await cg(`/onchain/wallets/${address}/pnl`, { networks: "solana", per_page: 300, page, sort: "total_buy_usd_desc" }, { ttlMs: 10 * 60_000 });
      const stats = json.data?.attributes?.token_stats ?? [];
      for (const s of stats) {
        const p = Number(s.average_buy_price_usd);
        if (p > 0) avgBuy[s.address] = p;
      }
      if (stats.length < 300) break;
    }
  } catch {
    // Without costs we can still show empty accounts and tokens with no market.
  }

  // Current price and metadata for every held token.
  const meta = {};
  const mints = [...new Set(accounts.filter((a) => a.amount > 0).map((a) => a.mint))];
  for (let i = 0; i < mints.length; i += BATCH) {
    const chunk = mints.slice(i, i + BATCH);
    try {
      const json = await cg(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`, {}, { ttlMs: 10 * 60_000 });
      for (const d of json.data ?? []) {
        const a = d.attributes;
        meta[a.address] = {
          symbol: a.symbol,
          name: a.name,
          image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
          priceUsd: a.price_usd == null ? null : Number(a.price_usd),
        };
      }
    } catch {
      // A token CoinGecko doesn't know at all is treated as having no market.
    }
  }

  const dead = [];
  const empty = [];
  for (const a of accounts) {
    if (a.frozen || a.blocked) continue;
    if (a.amount === 0) {
      empty.push({ account: a.account, program: a.program, mint: a.mint, rentLamports: a.rentLamports });
      continue;
    }
    const m = meta[a.mint];
    const priceUsd = m?.priceUsd ?? null;
    const valueUsd = priceUsd == null ? 0 : a.amount * priceUsd;
    const costUsd = avgBuy[a.mint] ? a.amount * avgBuy[a.mint] : null;
    const noMarket = priceUsd == null || priceUsd === 0;
    const downHard = !noMarket && costUsd > 0 && valueUsd < costUsd * DOWN_SHARE && valueUsd < DOWN_MAX_USD;
    if (!noMarket && !downHard) continue;
    // No price and no record of buying it here (or CoinGecko doesn't know it):
    // it may be a real asset CoinGecko just doesn't price, like a tokenized
    // stock. Show it, but never suggest closing it.
    const unsure = noMarket && (!m || costUsd == null);
    dead.push({
      ...a,
      symbol: m?.symbol || null,
      name: m?.name || null,
      image: m?.image || null,
      priceUsd,
      valueUsd,
      costUsd,
      lossUsd: costUsd == null ? null : valueUsd - costUsd,
      status: unsure ? "unsure" : noMarket ? "no-market" : "down",
    });
  }
  dead.sort((x, y) => (y.costUsd ?? 0) - (x.costUsd ?? 0));

  return Response.json({ dead, empty, checkedAt: new Date().toISOString() });
}
