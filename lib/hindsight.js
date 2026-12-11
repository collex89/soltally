// Hindsight: what everything you sold this year is worth today.
// For each token sold: what you got for it then (in the report's unit, at that
// day's rate) against the same amount at today's price (at today's rate).

import { short } from "./gains";

const DUST_USD = 0.5; // ignore token rows smaller than this on both sides
const NOISE = 0.02;

export function computeHindsight({ disposals, prices, rateNow, tokens = {} }) {
  const byMint = new Map();
  for (const d of disposals) {
    const row = byMint.get(d.mint) || { mint: d.mint, amount: 0, soldUsd: 0, soldLocal: 0, sales: 0 };
    row.amount += d.amount;
    row.soldUsd += d.proceedsUsd;
    row.soldLocal += d.proceedsLocal;
    row.sales++;
    byMint.set(d.mint, row);
  }

  const rows = [];
  let unknown = 0;
  for (const r of byMint.values()) {
    if (!(r.mint in prices)) {
      unknown++;
      continue;
    }
    const price = prices[r.mint];
    const nowUsd = price ? r.amount * price : 0;
    const nowLocal = nowUsd * rateNow;
    rows.push({
      ...r,
      symbol: tokens[r.mint]?.symbol || short(r.mint),
      image: tokens[r.mint]?.image || null,
      price,
      noMarket: !price,
      nowUsd,
      nowLocal,
      diffLocal: nowLocal - r.soldLocal,
    });
  }

  const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
  const soldFor = sum(rows, (r) => r.soldLocal);
  const worthNow = sum(rows, (r) => r.nowLocal);
  // Skip dust, and moves under 2% (a stablecoin drifting by a cent isn't a regret).
  const visible = rows.filter(
    (r) => (r.soldUsd >= DUST_USD || r.nowUsd >= DUST_USD) && Math.abs(r.diffLocal) >= NOISE * Math.max(r.soldLocal, r.nowLocal)
  );
  const early = visible.filter((r) => r.diffLocal > 0).sort((a, b) => b.diffLocal - a.diffLocal);
  const exits = visible.filter((r) => r.diffLocal < 0).sort((a, b) => a.diffLocal - b.diffLocal);

  return {
    soldFor,
    worthNow,
    diff: worthNow - soldFor,
    leftOnTable: sum(early, (r) => r.diffLocal),
    dodged: -sum(exits, (r) => r.diffLocal),
    early,
    exits,
    dead: rows.filter((r) => r.noMarket && r.soldUsd >= DUST_USD).length,
    tokensCompared: rows.length,
    unknown,
  };
}
