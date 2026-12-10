// SolTally gains engine. Runs in the browser on trades fetched from CoinGecko.
//
// Rules (also written in the README and shown in the app):
// - Every swap disposes of the token sent and acquires the token received.
// - Disposal proceeds = the swap's USD value at the minute it happened.
// - Cost basis = FIFO over lots bought earlier in the same year.
// - If a sale has no earlier lot this year (bought before the year, or received
//   by transfer), cost basis falls back to CoinGecko's lifetime average buy price
//   for that token, converted at the year's first-day rate. If CoinGecko has no
//   average either, cost is 0 and the row is marked "unknown" (this overstates
//   the gain on purpose, so it's never hidden).
// - Stablecoins (USDC, USDT, PYUSD) are treated as cash: no gain or loss.
// - Every figure is converted to the chosen currency at that UTC day's rate.

export const SOL_MINT = "So11111111111111111111111111111111111111112";
const STABLES = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
]);

export const isStable = (mint) => STABLES.has(mint);

const EPS = 1e-9;

export function makeRateLookup(rates, flat) {
  if (flat) return () => flat;
  const days = Object.keys(rates).sort();
  return (day) => {
    if (rates[day]) return rates[day];
    // Nearest earlier day, else the first known day.
    let lo = 0;
    let hi = days.length - 1;
    let best = days[0];
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (days[mid] <= day) {
        best = days[mid];
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return rates[best] ?? 1;
  };
}

export function computeReport({ trades, rateFor, avgBuyUsd = {}, year, tokens = {}, unit = "usd" }) {
  // In a fiat report, stablecoins are cash. In a SOL report, SOL itself is the
  // cash: swapping SOL in or out adds no gain, and every other token (stablecoins
  // included) is measured against SOL.
  const inSol = unit === "sol";
  const isCash = (mint) => (inSol ? mint === SOL_MINT : isStable(mint));
  // For a SOL report, use the SOL price from the swap itself when the swap
  // touched SOL: that's the exact rate at that minute, not a daily average.
  const rateOf = (t, day) => {
    if (inSol) {
      if (t.from === SOL_MINT && t.fromPriceUsd > 0) return 1 / t.fromPriceUsd;
      if (t.to === SOL_MINT && t.toPriceUsd > 0) return 1 / t.toPriceUsd;
    }
    return rateFor(day);
  };
  const seen = new Set();
  const list = trades
    .filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return t.ts && t.ts.startsWith(String(year));
    })
    .sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));

  const yearStartRate = rateFor(`${year}-01-01`);
  const lots = new Map(); // mint -> [{ qty, costUsd, costLocal }]
  const disposals = [];
  let unpriced = 0;

  for (const t of list) {
    let usd = Number.isFinite(t.usd) && t.usd > 0 ? t.usd : t.fromAmount * t.fromPriceUsd;
    if (!Number.isFinite(usd) || usd <= 0) {
      unpriced++;
      continue;
    }
    const day = t.ts.slice(0, 10);
    const rate = rateOf(t, day);

    // 1. Disposal of the token sent.
    if (!isCash(t.from) && t.fromAmount > 0) {
      let need = t.fromAmount;
      let costUsd = 0;
      let costLocal = 0;
      let matched = 0;
      const q = lots.get(t.from) || [];
      while (need > EPS && q.length) {
        const lot = q[0];
        const take = Math.min(lot.qty, need);
        const share = take / lot.qty;
        costUsd += lot.costUsd * share;
        costLocal += lot.costLocal * share;
        lot.costUsd -= lot.costUsd * share;
        lot.costLocal -= lot.costLocal * share;
        lot.qty -= take;
        need -= take;
        matched += take;
        if (lot.qty <= EPS * Math.max(1, take)) q.shift();
      }
      lots.set(t.from, q);

      let basis = "fifo";
      if (need > EPS * Math.max(1, t.fromAmount)) {
        const avg = avgBuyUsd[t.from];
        if (avg > 0) {
          costUsd += need * avg;
          costLocal += need * avg * yearStartRate;
          basis = matched > 0 ? "mixed" : "average";
        } else {
          basis = matched > 0 ? "mixed-unknown" : "unknown";
        }
      }

      const proceedsUsd = usd;
      const proceedsLocal = usd * rate;
      disposals.push({
        id: t.id,
        ts: t.ts,
        day,
        month: Number(day.slice(5, 7)) - 1,
        tx: t.tx,
        mint: t.from,
        gotMint: t.to,
        amount: t.fromAmount,
        proceedsUsd,
        costUsd,
        gainUsd: proceedsUsd - costUsd,
        proceedsLocal,
        costLocal,
        gainLocal: proceedsLocal - costLocal,
        rate,
        basis,
        dex: t.dex,
      });
    }

    // 2. Acquisition of the token received.
    if (!isCash(t.to) && t.toAmount > 0) {
      const q = lots.get(t.to) || [];
      q.push({ qty: t.toAmount, costUsd: usd, costLocal: usd * rate });
      lots.set(t.to, q);
    }
  }

  // Per token.
  const byToken = new Map();
  for (const d of disposals) {
    const row =
      byToken.get(d.mint) ||
      {
        mint: d.mint,
        symbol: tokens[d.mint]?.symbol || short(d.mint),
        name: tokens[d.mint]?.name || "Unknown token",
        image: tokens[d.mint]?.image || null,
        listed: tokens[d.mint]?.listed ?? null,
        sales: 0,
        proceedsLocal: 0,
        costLocal: 0,
        gainLocal: 0,
        estimated: 0,
      };
    row.sales++;
    row.proceedsLocal += d.proceedsLocal;
    row.costLocal += d.costLocal;
    row.gainLocal += d.gainLocal;
    if (d.basis !== "fifo") row.estimated++;
    byToken.set(d.mint, row);
  }
  const tokensSorted = [...byToken.values()].sort((a, b) => Math.abs(b.gainLocal) - Math.abs(a.gainLocal));

  const months = Array.from({ length: 12 }, () => 0);
  let gains = 0;
  let losses = 0;
  let proceeds = 0;
  let cost = 0;
  for (const d of disposals) {
    months[d.month] += d.gainLocal;
    proceeds += d.proceedsLocal;
    cost += d.costLocal;
    if (d.gainLocal >= 0) gains += d.gainLocal;
    else losses += d.gainLocal;
  }

  const estimated = disposals.filter((d) => d.basis !== "fifo").length;
  const unknown = disposals.filter((d) => d.basis.includes("unknown")).length;
  const unlisted = tokensSorted.filter((t) => t.listed === false).length;

  return {
    year,
    unit,
    swaps: list.length,
    disposals,
    tokens: tokensSorted,
    months,
    totals: {
      proceeds,
      cost,
      net: proceeds - cost,
      gains,
      losses,
      sales: disposals.length,
      tokensSold: tokensSorted.length,
      estimated,
      unknown,
      unlisted,
      unpriced,
    },
  };
}

// The year wrap's trading side: swap volume by month and half, the most traded
// token and the biggest swap. Money in / out (transfers) lives in lib/flows.js.
export function computeWrap({ trades, rateFor, year, unit = "usd", tokens = {} }) {
  const inSol = unit === "sol";
  const isCashMint = (m) => m === SOL_MINT || isStable(m);
  const seen = new Set();
  const months = Array.from({ length: 12 }, () => ({ volume: 0, swaps: 0 }));
  const byToken = new Map();
  let volume = 0;
  let swaps = 0;
  let biggest = null;

  for (const t of trades) {
    if (seen.has(t.id) || !t.ts?.startsWith(String(year))) continue;
    seen.add(t.id);
    const usd = Number.isFinite(t.usd) && t.usd > 0 ? t.usd : t.fromAmount * t.fromPriceUsd;
    if (!Number.isFinite(usd) || usd <= 0) continue;
    const day = t.ts.slice(0, 10);
    let rate = rateFor(day);
    if (inSol) {
      if (t.from === SOL_MINT && t.fromPriceUsd > 0) rate = 1 / t.fromPriceUsd;
      else if (t.to === SOL_MINT && t.toPriceUsd > 0) rate = 1 / t.toPriceUsd;
    }
    const v = usd * rate;
    const m = Number(day.slice(5, 7)) - 1;

    swaps++;
    volume += v;
    months[m].volume += v;
    months[m].swaps++;

    // Most-traded token (not counting SOL and stables).
    for (const mint of [t.from, t.to]) {
      if (isCashMint(mint)) continue;
      const row = byToken.get(mint) || { mint, volume: 0, swaps: 0 };
      row.volume += v;
      row.swaps++;
      byToken.set(mint, row);
    }
    if (!biggest || v > biggest.value) biggest = { value: v, ts: t.ts, tx: t.tx, from: t.from, to: t.to };
  }

  const busiest = months.reduce((best, mo, i) => (mo.volume > (best?.volume ?? 0) ? { month: i, ...mo } : best), null);
  const h1 = months.slice(0, 6).reduce((s, mo) => s + mo.volume, 0);
  const h2 = months.slice(6).reduce((s, mo) => s + mo.volume, 0);
  const top = [...byToken.values()].sort((a, b) => b.volume - a.volume)[0] || null;
  const label = (mint) => tokens[mint]?.symbol || short(mint);

  return {
    year,
    unit,
    swaps,
    volume,
    months,
    busiest,
    half: { h1, h2, busier: h1 === h2 ? null : h1 > h2 ? "first" : "second", share: volume ? Math.max(h1, h2) / volume : 0 },
    topToken: top && { ...top, symbol: label(top.mint), image: tokens[top.mint]?.image || null },
    tokensTraded: byToken.size,
    biggest: biggest && { ...biggest, fromSymbol: label(biggest.from), toSymbol: label(biggest.to) },
  };
}

export function short(mint) {
  return mint ? `${mint.slice(0, 4)}…${mint.slice(-4)}` : "";
}

export const BASIS_LABEL = {
  fifo: "Matched to a buy this year (FIFO)",
  mixed: "Partly matched; rest from CoinGecko average buy price",
  average: "Bought before this year; CoinGecko average buy price",
  "mixed-unknown": "Partly matched; rest has no known cost",
  unknown: "No known cost; counted as zero",
};

// Year windows of at most 30 days, as UNIX seconds, capped at "now".
export function yearWindows(year, nowMs = Date.now()) {
  const start = Date.UTC(year, 0, 1) / 1000;
  const end = Math.min(Date.UTC(year + 1, 0, 1) / 1000, Math.floor(nowMs / 1000));
  const step = 30 * 24 * 60 * 60;
  const out = [];
  for (let from = start; from < end; from += step) {
    out.push({ from, to: Math.min(from + step - 1, end) });
  }
  return out;
}
