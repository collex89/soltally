// Money in / money out for the year wrap: everything the wallet received and
// everything it sent, valued at the time it moved.
//
// Input is one entry per transaction with the wallet's net change per asset
// (from /api/transfers). Swaps are left out before this point; any other
// transaction that both adds one asset and removes another is treated as a
// swap too and skipped. Token-account rent (a few thousandths of a SOL moving
// alongside a token) is ignored so it doesn't turn a transfer into a "swap".

import { SOL_MINT, isStable } from "./gains";

const RENT_SOL = 0.0025;

// Price lookup for a mint at a moment, from the wallet's own swaps.
export function makePriceBook(trades) {
  const book = new Map();
  const put = (mint, ts, p) => {
    if (!(p > 0)) return;
    const arr = book.get(mint) || [];
    arr.push([ts, p]);
    book.set(mint, arr);
  };
  for (const t of trades) {
    put(t.from, t.ts, t.fromPriceUsd);
    put(t.to, t.ts, t.toPriceUsd);
  }
  for (const arr of book.values()) arr.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return (mint, ts) => {
    const arr = book.get(mint);
    if (!arr) return null;
    let best = arr[0];
    for (const e of arr) {
      if (Math.abs(Date.parse(e[0]) - Date.parse(ts)) < Math.abs(Date.parse(best[0]) - Date.parse(ts))) best = e;
    }
    return best[1];
  };
}

// solRateFor(day) is USD -> SOL for that day (from /api/rates?currency=sol).
export function computeFlows({ txs, year, rateFor, solRateFor, priceOf }) {
  let moneyIn = 0;
  let moneyOut = 0;
  let receivedCount = 0;
  let sentCount = 0;
  let unvalued = 0;
  let skippedSwaps = 0;
  const months = Array.from({ length: 12 }, () => ({ in: 0, out: 0 }));
  let biggestIn = null;
  let biggestOut = null;

  const usdOf = (mint, amount, ts, day) => {
    if (mint === SOL_MINT) {
      const r = solRateFor(day);
      return r > 0 ? amount / r : null;
    }
    if (isStable(mint)) return amount;
    const p = priceOf(mint, ts);
    return p ? amount * p : null;
  };

  for (const tx of txs) {
    if (!tx.ts.startsWith(String(year))) continue;
    const day = tx.ts.slice(0, 10);
    const m = Number(day.slice(5, 7)) - 1;
    let ch = tx.changes;
    const pos = ch.filter((c) => c.amount > 0);
    const neg = ch.filter((c) => c.amount < 0);
    const rentOnly = (list) => list.every((c) => c.mint === SOL_MINT && Math.abs(c.amount) <= RENT_SOL);
    if (pos.length && neg.length) {
      if (rentOnly(neg)) ch = pos; // received a token, paid rent for its account
      else if (rentOnly(pos)) ch = neg; // sent a token, got an account's rent back
      else {
        skippedSwaps++;
        continue;
      }
    }

    for (const c of ch) {
      const usd = usdOf(c.mint, Math.abs(c.amount), tx.ts, day);
      if (usd == null) {
        unvalued++;
        continue;
      }
      const v = usd * rateFor(day);
      if (c.amount > 0) {
        moneyIn += v;
        months[m].in += v;
        receivedCount++;
        if (!biggestIn || v > biggestIn.value) biggestIn = { value: v, sig: tx.sig, ts: tx.ts, mint: c.mint };
      } else {
        moneyOut += v;
        months[m].out += v;
        sentCount++;
        if (!biggestOut || v > biggestOut.value) biggestOut = { value: v, sig: tx.sig, ts: tx.ts, mint: c.mint };
      }
    }
  }

  return { moneyIn, moneyOut, pnl: moneyIn - moneyOut, receivedCount, sentCount, unvalued, skippedSwaps, months, biggestIn, biggestOut };
}
