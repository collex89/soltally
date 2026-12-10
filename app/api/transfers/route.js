import { isSolanaAddress, jsonError } from "@/lib/server/coingecko";

// What a wallet received and sent, read from Solana RPC.
//
// Two modes:
//   ?address=..&year=..         -> the year's successful transaction signatures
//   ?address=..&sigs=a,b,c      -> for each transaction, how much of each asset
//                                  the wallet gained or lost (fees excluded)
// The browser lists signatures first, drops the ones it already knows are swaps
// (from CoinGecko), and asks for the rest in small batches so it can show progress.

const RPC = process.env.SOLANA_RPC || process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.mainnet-beta.solana.com";
const SOL = "So11111111111111111111111111111111111111112";
const MAX_SIGS = 5000;
const MAX_BATCH = 15;
// The public endpoint allows ~1 getTransaction a second, so read one at a time.
// A keyed RPC in SOLANA_RPC (e.g. a free Helius key, ~10 a second) can take more.
const CONCURRENCY = Number(process.env.SOLANA_RPC_CONCURRENCY) || (process.env.SOLANA_RPC ? 5 : 1);

async function rpc(method, params, tries = 10) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      cache: "no-store",
    });
    if (res.status === 429 || res.status >= 500) {
      // Public RPC allows ~1 getTransaction a second; wait as long as it asks (capped).
      const wait = Math.min(Number(res.headers.get("retry-after")) || 2, 10);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    return json.result;
  }
  throw new Error("Solana RPC is busy");
}

const TOKEN_PROGRAMS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];
const MAX_TOKEN_ACCOUNTS = 60;

// One address's successful signatures inside [start, end).
async function sigsFor(address, start, end, cap) {
  const out = [];
  let before;
  for (;;) {
    const page = await rpc("getSignaturesForAddress", [address, { limit: 1000, before }]);
    if (!page.length) break;
    for (const s of page) {
      if (!s.err && s.blockTime >= start && s.blockTime < end) out.push({ sig: s.signature, t: s.blockTime });
    }
    before = page[page.length - 1].signature;
    if (page[page.length - 1].blockTime < start || page.length < 1000 || out.length >= cap) break;
  }
  return out;
}

// A token transfer often names only the wallet's token account, not the wallet,
// so the wallet's own history misses most incoming tokens. Read each of its
// token accounts' histories too. (Accounts already closed can't be found.)
async function signatures(address, year) {
  const start = Date.UTC(year, 0, 1) / 1000;
  const end = Date.UTC(year + 1, 0, 1) / 1000;
  const accounts = (
    await Promise.all(
      TOKEN_PROGRAMS.map((programId) => rpc("getTokenAccountsByOwner", [address, { programId }, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }]))
    )
  )
    .flatMap((r) => r.value.map((v) => v.pubkey))
    .slice(0, MAX_TOKEN_ACCOUNTS);

  const seen = new Map();
  const all = [address, ...accounts];
  for (let k = 0; k < all.length && seen.size < MAX_SIGS; k += CONCURRENCY) {
    const pages = await Promise.all(all.slice(k, k + CONCURRENCY).map((a) => sigsFor(a, start, end, MAX_SIGS)));
    for (const list of pages) for (const s of list) seen.set(s.sig, s);
  }
  const sorted = [...seen.values()].sort((x, y) => y.t - x.t);
  return { sigs: sorted.slice(0, MAX_SIGS), truncated: sorted.length >= MAX_SIGS, tokenAccounts: accounts.length };
}

// Net change per asset for `owner` in one transaction. Wrapped SOL is merged
// into SOL. The network fee is added back, so paying a fee isn't "sending".
function changes(tx, owner) {
  if (!tx?.meta || tx.meta.err) return null;
  const keys = tx.transaction.message.accountKeys.map((k) => (typeof k === "string" ? k : k.pubkey));
  const delta = new Map();
  const add = (mint, v) => delta.set(mint, (delta.get(mint) || 0) + v);

  const i = keys.indexOf(owner);
  if (i >= 0) {
    let lamports = tx.meta.postBalances[i] - tx.meta.preBalances[i];
    if (i === 0) lamports += tx.meta.fee;
    add(SOL, lamports / 1e9);
  }
  const tok = (list, sign) => {
    for (const b of list || []) {
      if (b.owner !== owner) continue;
      add(b.mint, sign * Number(b.uiTokenAmount.uiAmountString || 0));
    }
  };
  tok(tx.meta.preTokenBalances, -1);
  tok(tx.meta.postTokenBalances, 1);

  const out = [];
  for (const [mint, v] of delta) if (Math.abs(v) > 1e-9) out.push({ mint, amount: v });
  return out;
}

export async function GET(request) {
  const p = request.nextUrl.searchParams;
  const address = p.get("address");
  if (!isSolanaAddress(address)) return jsonError("That doesn't look like a Solana wallet address.");

  const sigList = p.get("sigs");
  if (!sigList) {
    const year = Number(p.get("year"));
    if (!Number.isInteger(year) || year < 2020 || year > 2100) return jsonError("Bad year.");
    try {
      return Response.json(await signatures(address, year));
    } catch {
      return jsonError("Couldn't read this wallet's history from Solana. Try again in a moment.", 502);
    }
  }

  const sigs = sigList.split(",").filter(Boolean).slice(0, MAX_BATCH);
  const txs = [];
  let failed = 0;
  try {
    const read = async (sig) => {
      let tx;
      try {
        tx = await rpc("getTransaction", [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]);
      } catch (e) {
        if (/busy/.test(e.message)) throw e;
        failed++; // one unreadable transaction shouldn't sink the batch
        return;
      }
      const c = changes(tx, address);
      if (c && c.length) txs.push({ sig, ts: new Date(tx.blockTime * 1000).toISOString(), changes: c });
    };
    for (let k = 0; k < sigs.length; k += CONCURRENCY) {
      await Promise.all(sigs.slice(k, k + CONCURRENCY).map(read));
    }
  } catch (e) {
    console.error("transfers:", e.message);
    return jsonError("Solana RPC is busy. Try again in a moment.", 503);
  }
  return Response.json({ txs, failed });
}
