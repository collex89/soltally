"use client";

import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { DownloadSimple, CalendarBlank, ArrowUpRight } from "@phosphor-icons/react";
import Rosette from "./Rosette";
import { money } from "@/lib/format";
import { short, makeRateLookup } from "@/lib/gains";
import { computeFlows, makePriceBook } from "@/lib/flows";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const LOGO_SEED = "0f4c45c0262d17806d10211eeef2ec00"; // same mark as the site header
const LOGO_MONTHS = [1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1, 1];
const BATCH = 15;

const pct = (x) => `${Math.round(x * 100)}%`;

// Transfers per wallet+year, kept across currency switches and rebuilds.
const cache = new Map();

async function getJson(url) {
  const res = await fetch(url);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong.");
  return json;
}

async function loadTransfers(address, year, swapTxs, onProgress) {
  const [{ sigs, truncated }, sol] = await Promise.all([
    getJson(`/api/transfers?address=${address}&year=${year}`),
    getJson(`/api/rates?currency=sol&year=${year}`),
  ]);
  // Swaps are already known from CoinGecko; only read the rest.
  const todo = sigs.map((s) => s.sig).filter((s) => !swapTxs.has(s));
  const txs = [];
  onProgress({ done: 0, total: todo.length });
  for (let i = 0; i < todo.length; i += BATCH) {
    const url = `/api/transfers?address=${address}&sigs=${todo.slice(i, i + BATCH).join(",")}`;
    let j;
    // The public RPC sometimes says "busy"; wait and retry a few times.
    for (let attempt = 0; ; attempt++) {
      try {
        j = await getJson(url);
        break;
      } catch (e) {
        if (attempt >= 3) throw e;
        await new Promise((r) => setTimeout(r, 10_000));
      }
    }
    txs.push(...j.txs);
    onProgress({ done: Math.min(i + BATCH, todo.length), total: todo.length });
  }
  return { txs, sol, truncated, scanned: sigs.length, read: todo.length };
}

function halfLine(w) {
  if (!w.half.busier) return "Even across both halves";
  return `${w.half.busier === "first" ? "Jan–Jun" : "Jul–Dec"} · ${pct(w.half.share)} of volume`;
}

const WrapCard = forwardRef(function WrapCard({ wrap, flows, currency, address, showPnl, hash }, ref) {
  const volMonths = wrap.months.map((m) => m.volume);
  return (
    <div ref={ref} className="relative w-[340px] overflow-hidden rounded-[1.5rem] bg-note p-6 text-on-note" style={{ fontFamily: "var(--font-geist-sans)" }}>
      <div className="pointer-events-none absolute -bottom-20 -right-20 opacity-50">
        <Rosette months={volMonths} seed={hash} size={260} animate={false} title="" />
      </div>
      <div className="relative">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-on-note/10 ring-1 ring-on-note/20">
            <Rosette months={LOGO_MONTHS} seed={LOGO_SEED} size={22} animate={false} title="" />
          </span>
          <span className="text-sm font-semibold tracking-tight">SolTally</span>
          <span className="ml-auto font-mono text-[11px] text-on-note-2">{short(address)}</span>
        </div>

        <p className="mt-8 text-xs uppercase tracking-[0.14em] text-on-note-2">My {wrap.year} wrap</p>

        <div className="mt-3 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-on-note-2">Money in</p>
            <p className="mt-1 text-2xl font-semibold leading-none tracking-[-0.03em] tnum">{flows ? money(flows.moneyIn, currency, { compact: true }) : "…"}</p>
          </div>
          <div>
            <p className="text-xs text-on-note-2">Money out</p>
            <p className="mt-1 text-2xl font-semibold leading-none tracking-[-0.03em] tnum">{flows ? money(flows.moneyOut, currency, { compact: true }) : "…"}</p>
          </div>
        </div>

        {showPnl && flows && (
          <div className="mt-4 rounded-xl bg-on-note/[0.08] px-3 py-2.5 ring-1 ring-on-note/15">
            <p className="text-[11px] text-on-note-2">PnL estimate (in − out)</p>
            <p className={`mt-0.5 text-xl font-semibold tnum ${flows.pnl < 0 ? "text-[#f6b3b6]" : ""}`}>{money(flows.pnl, currency, { signed: true, compact: true })}</p>
          </div>
        )}

        <dl className="mt-5 space-y-2.5 text-[12px]">
          {wrap.busiest && (
            <div className="flex justify-between gap-3">
              <dt className="text-on-note-2">Busiest month</dt>
              <dd className="text-right font-medium">{MONTHS[wrap.busiest.month]}</dd>
            </div>
          )}
          {wrap.swaps > 0 && (
            <div className="flex justify-between gap-3">
              <dt className="text-on-note-2">Busier half</dt>
              <dd className="text-right font-medium">{halfLine(wrap)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-on-note-2">Swaps</dt>
            <dd className="text-right font-medium tnum">{wrap.swaps.toLocaleString("en")}</dd>
          </div>
          {wrap.topToken && (
            <div className="flex justify-between gap-3">
              <dt className="text-on-note-2">Most traded</dt>
              <dd className="text-right font-medium">{wrap.topToken.symbol}</dd>
            </div>
          )}
        </dl>

        <p className="mt-6 border-t border-on-note/20 pt-3 text-[10px] text-on-note-2">Prices by CoinGecko · balances from Solana · soltally</p>
      </div>
    </div>
  );
});

export default function YearWrap({ wrap, currency, address, hash, trades, rateFor }) {
  const [showPnl, setShowPnl] = useState(true);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState({ data: null, error: "", progress: null, key: "" });
  const [retry, setRetry] = useState(0);
  const cardRef = useRef(null);
  const key = `${address}:${wrap.year}`;

  useEffect(() => {
    let live = true;
    let entry = cache.get(key);
    if (!entry) {
      const swapTxs = new Set(trades.map((t) => t.tx));
      const e = { progress: null, subs: new Set() };
      e.promise = loadTransfers(address, wrap.year, swapTxs, (p) => {
        e.progress = p;
        e.subs.forEach((f) => f(p));
      });
      e.promise.catch(() => cache.delete(key));
      cache.set(key, e);
      entry = e;
    }
    const sub = (progress) => live && setState((s) => ({ ...s, progress, key }));
    entry.subs.add(sub);
    if (entry.progress) sub(entry.progress);
    entry.promise.then(
      (data) => live && setState({ data, error: "", progress: null, key }),
      (e) => live && setState({ data: null, error: e.message, progress: null, key })
    );
    return () => {
      live = false;
      entry.subs.delete(sub);
    };
  }, [key, address, wrap.year, trades, retry]);

  const data = state.key === key ? state.data : null;
  const flows = useMemo(() => {
    if (!data) return null;
    return computeFlows({
      txs: data.txs,
      year: wrap.year,
      rateFor,
      solRateFor: makeRateLookup(data.sol.rates, data.sol.flat),
      priceOf: makePriceBook(trades),
    });
  }, [data, wrap.year, rateFor, trades]);

  const maxVol = Math.max(...wrap.months.map((m) => m.volume), 1e-9);

  async function save() {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      const url = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = `soltally-wrap-${wrap.year}-${address.slice(0, 6)}.png`;
      a.click();
    } finally {
      setBusy(false);
    }
  }

  const loading = !flows && !state.error;

  return (
    <section aria-labelledby="wrap-title" className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-start">
      <div className="rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06]">
        <div className="rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">
          <h3 id="wrap-title" className="flex items-center gap-2 text-[15px] font-semibold">
            <CalendarBlank size={18} weight="light" className="text-note" /> Your {wrap.year} wrap
          </h3>
          <p className="mt-1 max-w-[68ch] text-sm text-ink-2">
            Money in is everything this wallet received in {wrap.year}; money out is everything it sent to other wallets. Each transfer is valued on the day it moved. Swaps aren&apos;t transfers, so they&apos;re left out of both.
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3" aria-busy={loading}>
            <div>
              <dt className="text-ink-2">Money in</dt>
              <dd className="mt-1 text-lg font-semibold tnum">{flows ? money(flows.moneyIn, currency) : "…"}</dd>
              {flows && <dd className="text-xs text-ink-3">{flows.receivedCount} received</dd>}
            </div>
            <div>
              <dt className="text-ink-2">Money out</dt>
              <dd className="mt-1 text-lg font-semibold tnum">{flows ? money(flows.moneyOut, currency) : "…"}</dd>
              {flows && <dd className="text-xs text-ink-3">{flows.sentCount} sent</dd>}
            </div>
            <div>
              <dt className="text-ink-2">PnL estimate (in − out)</dt>
              <dd className={`mt-1 text-lg font-semibold tnum ${flows?.pnl > 0 ? "text-gain-ink" : flows?.pnl < 0 ? "text-loss-ink" : ""}`}>
                {flows ? money(flows.pnl, currency, { signed: true }) : "…"}
              </dd>
            </div>
          </dl>

          {loading && (
            <p className="mt-3 text-sm text-ink-2" aria-live="polite">
              {state.progress
                ? `Reading this wallet's transfers from Solana… ${state.progress.done} of ${state.progress.total}`
                : "Listing this wallet's transactions…"}
            </p>
          )}
          {state.error && (
            <p className="mt-3 text-sm text-loss-ink">
              {state.error}{" "}
              <button onClick={() => setRetry((n) => n + 1)} className="text-note underline">
                Try again
              </button>
            </p>
          )}
          {flows && (flows.biggestIn || flows.biggestOut) && (
            <p className="mt-3 text-sm text-ink-2">
              {flows.biggestIn && (
                <>
                  Biggest received: {money(flows.biggestIn.value, currency)}{" "}
                  <a href={`https://solscan.io/tx/${flows.biggestIn.sig}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-note underline">
                    Solscan <ArrowUpRight size={12} weight="light" />
                  </a>
                  .{" "}
                </>
              )}
              {flows.biggestOut && (
                <>
                  Biggest sent: {money(flows.biggestOut.value, currency)}{" "}
                  <a href={`https://solscan.io/tx/${flows.biggestOut.sig}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-note underline">
                    Solscan <ArrowUpRight size={12} weight="light" />
                  </a>
                  .
                </>
              )}
            </p>
          )}

          {wrap.swaps > 0 && (
            <div className="mt-6 border-t border-rule pt-5">
              <h4 className="text-sm font-semibold">When you traded most</h4>
              <p className="mt-1 text-sm text-ink-2">
                {wrap.busiest && (
                  <>
                    <span className="font-medium text-ink">{MONTHS[wrap.busiest.month]}</span> was your busiest month: {wrap.busiest.swaps} swaps, {money(wrap.busiest.volume, currency)} swapped ({pct(wrap.busiest.volume / wrap.volume)} of the year).{" "}
                  </>
                )}
                {wrap.half.busier ? (
                  <>
                    The <span className="font-medium text-ink">{wrap.half.busier} half</span> ({wrap.half.busier === "first" ? "Jan–Jun" : "Jul–Dec"}) carried {pct(wrap.half.share)} of your swap volume.
                  </>
                ) : (
                  "Your swap volume was even across both halves."
                )}
              </p>
              <div className="mt-4 flex h-20 items-end gap-1.5" role="img" aria-label="Swap volume by month">
                {wrap.months.map((m, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      title={`${MONTHS[i]}: ${money(m.volume, currency)} · ${m.swaps} swaps`}
                      className={`w-full rounded-t-[4px] ${wrap.busiest?.month === i ? "bg-note" : "bg-ink/15"}`}
                      style={{ height: `${Math.max(m.volume ? 4 : 1, (m.volume / maxVol) * 64)}px` }}
                    />
                    <span className="text-[10px] text-ink-3">{MONTHS[i][0]}</span>
                  </div>
                ))}
              </div>
              {wrap.topToken && (
                <p className="mt-4 text-sm text-ink-2">
                  Most traded: <span className="font-medium text-ink">{wrap.topToken.symbol}</span>, {wrap.topToken.swaps} swaps, {money(wrap.topToken.volume, currency)}.
                </p>
              )}
            </div>
          )}

          <p className="mt-5 text-xs text-ink-3">
            The PnL estimate is simply money in minus money out. It doesn&apos;t count what the wallet still holds, so it isn&apos;t the same as the realised gain in the report.
            {flows?.unvalued > 0 && ` ${flows.unvalued} transfer${flows.unvalued === 1 ? "" : "s"} of tokens with no price (often spam airdrops) aren't counted.`}
            {data?.truncated && " This wallet has more than 5,000 transactions this year; only the latest 5,000 were read."}
          </p>
        </div>
      </div>

      <div className="mx-auto flex flex-col items-center gap-3">
        <WrapCard ref={cardRef} wrap={wrap} flows={flows} currency={currency} address={address} showPnl={showPnl} hash={hash} />
        <div className="flex flex-wrap items-center justify-center gap-3">
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <input type="checkbox" checked={showPnl} onChange={(e) => setShowPnl(e.target.checked)} className="h-4 w-4 accent-[var(--color-note)]" />
            Show PnL estimate on card
          </label>
          <button
            onClick={save}
            disabled={busy || !flows}
            className="inline-flex items-center gap-2 rounded-full bg-paper-2 px-4 py-2.5 text-sm ring-1 ring-rule transition-[transform,box-shadow] duration-300 ease-[var(--ease-spring)] hover:ring-ink-3 active:scale-[0.98] disabled:opacity-55"
          >
            <DownloadSimple size={18} weight="light" /> {busy ? "Saving…" : "Save card"}
          </button>
        </div>
      </div>
    </section>
  );
}
