"use client";

import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { DownloadSimple, ClockCounterClockwise } from "@phosphor-icons/react";
import Rosette from "./Rosette";
import { money } from "@/lib/format";
import { short } from "@/lib/gains";
import { computeHindsight } from "@/lib/hindsight";

const LOGO_SEED = "0f4c45c0262d17806d10211eeef2ec00";
const LOGO_MONTHS = [1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1, 1];
const SHOW = 4;

// Today's prices per set of sold tokens, kept across currency switches.
const cache = new Map();
function loadPrices(mints) {
  const key = mints.join(",");
  if (!cache.has(key)) {
    const p = fetch(`/api/prices?addresses=${key}`).then(async (res) => {
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Couldn't load today's prices.");
      return json;
    });
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key);
}

function TokenDot({ row }) {
  return row.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={row.image} alt="" width={20} height={20} className="h-5 w-5 rounded-full bg-ink/10" />
  ) : (
    <span className="h-5 w-5 rounded-full bg-ink/10" aria-hidden="true" />
  );
}

function Rows({ rows, currency, kind }) {
  if (!rows.length) {
    return <p className="mt-3 text-sm text-ink-3">{kind === "early" ? "Nothing you sold is worth more today." : "Nothing you sold has fallen since."}</p>;
  }
  return (
    <ul className="mt-3 divide-y divide-rule">
      {rows.slice(0, SHOW).map((r) => (
        <li key={r.mint} className="flex items-center gap-3 py-2.5 text-sm">
          <TokenDot row={r} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{r.symbol}</p>
            <p className="text-xs text-ink-3">
              Sold for {money(r.soldLocal, currency)} · {r.noMarket ? "no market today" : `worth ${money(r.nowLocal, currency)} now`}
            </p>
          </div>
          <span className={`shrink-0 font-medium tnum ${kind === "early" ? "text-loss-ink" : "text-gain-ink"}`}>
            {money(Math.abs(r.diffLocal), currency)}
          </span>
        </li>
      ))}
    </ul>
  );
}

const HindsightCard = forwardRef(function HindsightCard({ h, year, currency, address }, ref) {
  const regret = h.early[0];
  const exit = h.exits[0];
  return (
    <div ref={ref} className="relative w-[340px] overflow-hidden rounded-[1.5rem] bg-note-2 p-6 text-on-note" style={{ fontFamily: "var(--font-geist-sans)" }}>
      <div className="pointer-events-none absolute -bottom-24 -right-24 opacity-40">
        <Rosette months={LOGO_MONTHS} seed={LOGO_SEED} size={280} animate={false} title="" />
      </div>
      <div className="relative">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-on-note/10 ring-1 ring-on-note/20">
            <Rosette months={LOGO_MONTHS} seed={LOGO_SEED} size={22} animate={false} title="" />
          </span>
          <span className="text-sm font-semibold tracking-tight">SolTally</span>
          <span className="ml-auto font-mono text-[11px] text-on-note-2">{short(address)}</span>
        </div>

        <p className="mt-8 text-xs uppercase tracking-[0.14em] text-on-note-2">My {year} hindsight</p>
        <p className="mt-2 text-[13px] leading-snug text-on-note-2">Everything I sold this year is worth</p>
        <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em] tnum">{money(h.worthNow, currency, { compact: true })}</p>
        <p className="mt-1.5 text-[13px] text-on-note-2">
          today. I sold it for <span className="font-medium text-on-note tnum">{money(h.soldFor, currency, { compact: true })}</span>.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-on-note/[0.08] px-3 py-2.5 ring-1 ring-on-note/15">
            <p className="text-[11px] text-on-note-2">Left on the table</p>
            <p className={`mt-0.5 text-lg font-semibold tnum ${h.leftOnTable > 0 ? "text-[#f6b3b6]" : ""}`}>{money(h.leftOnTable, currency, { compact: true })}</p>
          </div>
          <div className="rounded-xl bg-on-note/[0.08] px-3 py-2.5 ring-1 ring-on-note/15">
            <p className="text-[11px] text-on-note-2">Losses dodged</p>
            <p className="mt-0.5 text-lg font-semibold tnum">{money(h.dodged, currency, { compact: true })}</p>
          </div>
        </div>

        <dl className="mt-5 space-y-2.5 text-[12px]">
          {regret && (
            <div className="flex justify-between gap-3">
              <dt className="text-on-note-2">Sold too early</dt>
              <dd className="text-right font-medium">{regret.symbol} · {money(regret.diffLocal, currency, { compact: true })}</dd>
            </div>
          )}
          {exit && (
            <div className="flex justify-between gap-3">
              <dt className="text-on-note-2">Best exit</dt>
              <dd className="text-right font-medium">{exit.symbol} · {money(-exit.diffLocal, currency, { compact: true })} dodged</dd>
            </div>
          )}
        </dl>

        <p className="mt-6 border-t border-on-note/20 pt-3 text-[10px] text-on-note-2">Prices by CoinGecko · soltally.vercel.app</p>
      </div>
    </div>
  );
});

export default function Hindsight({ disposals, tokens, currency, rateNow, address, year }) {
  const mints = useMemo(() => [...new Set(disposals.map((d) => d.mint))].sort(), [disposals]);
  const key = mints.join(",");
  const [state, setState] = useState({ key: "", prices: null, checkedAt: null, error: "" });
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!key) return;
    let live = true;
    loadPrices(key.split(",")).then(
      (j) => live && setState({ key, prices: j.prices, checkedAt: j.checkedAt, error: "" }),
      (e) => live && setState({ key, prices: null, checkedAt: null, error: e.message })
    );
    return () => {
      live = false;
    };
  }, [key, retry]);

  const prices = state.key === key ? state.prices : null;
  const h = useMemo(() => (prices ? computeHindsight({ disposals, prices, rateNow, tokens }) : null), [prices, disposals, rateNow, tokens]);

  async function save() {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      const url = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = `soltally-hindsight-${year}-${address.slice(0, 6)}.png`;
      a.click();
    } finally {
      setBusy(false);
    }
  }

  if (!mints.length) return null;
  const loading = !h && !(state.key === key && state.error);

  return (
    <section aria-labelledby="hindsight-title" className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-start">
      <div className="rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06]">
        <div className="rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">
          <h3 id="hindsight-title" className="flex items-center gap-2 text-[15px] font-semibold">
            <ClockCounterClockwise size={18} weight="light" className="text-note" /> Hindsight
          </h3>
          <p className="mt-1 max-w-[68ch] text-sm text-ink-2">
            Every token you sold in {year}, priced again today. What you got for it is valued on the day you sold; what it&apos;s worth now uses today&apos;s CoinGecko price and today&apos;s rate.
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3" aria-busy={loading}>
            <div>
              <dt className="text-ink-2">You sold it for</dt>
              <dd className="mt-1 text-lg font-semibold tnum">{h ? money(h.soldFor, currency) : "…"}</dd>
            </div>
            <div>
              <dt className="text-ink-2">Worth today</dt>
              <dd className="mt-1 text-lg font-semibold tnum">{h ? money(h.worthNow, currency) : "…"}</dd>
            </div>
            <div>
              <dt className="text-ink-2">Selling made you</dt>
              <dd className={`mt-1 text-lg font-semibold tnum ${h?.diff < 0 ? "text-gain-ink" : h?.diff > 0 ? "text-loss-ink" : ""}`}>
                {h ? money(-h.diff, currency, { signed: true }) : "…"}
              </dd>
              {h && <dd className="text-xs text-ink-3">{h.diff > 0 ? "holding would have paid more" : h.diff < 0 ? "better than holding" : "the same as holding"}</dd>}
            </div>
          </dl>

          {loading && <p className="mt-3 text-sm text-ink-2" aria-live="polite">Checking today&apos;s price for {mints.length} tokens on CoinGecko…</p>}
          {state.key === key && state.error && (
            <p className="mt-3 text-sm text-loss-ink">
              {state.error}{" "}
              <button onClick={() => setRetry((n) => n + 1)} className="text-note underline">
                Try again
              </button>
            </p>
          )}

          {h && (
            <div className="mt-6 grid gap-6 border-t border-rule pt-5 md:grid-cols-2">
              <div>
                <h4 className="text-sm font-semibold">Sold too early</h4>
                <p className="mt-0.5 text-xs text-ink-3">{h.early.length ? `${money(h.leftOnTable, currency)} left on the table` : " "}</p>
                <Rows rows={h.early} currency={currency} kind="early" />
              </div>
              <div>
                <h4 className="text-sm font-semibold">Good exits</h4>
                <p className="mt-0.5 text-xs text-ink-3">{h.exits.length ? `${money(h.dodged, currency)} of losses dodged` : " "}</p>
                <Rows rows={h.exits} currency={currency} kind="exits" />
              </div>
            </div>
          )}

          {h && (
            <p className="mt-5 text-xs text-ink-3">
              Compares the amount you sold, not what you still hold. {h.dead > 0 && `${h.dead} token${h.dead === 1 ? " has" : "s have"} no market today, so ${h.dead === 1 ? "it counts" : "they count"} as worth nothing. `}
              {h.unknown > 0 && `${h.unknown} token${h.unknown === 1 ? "" : "s"} couldn't be priced and ${h.unknown === 1 ? "is" : "are"} left out. `}
              Prices checked {new Date(state.checkedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}.
            </p>
          )}
        </div>
      </div>

      {h && (
        <div className="mx-auto flex flex-col items-center gap-3">
          <HindsightCard ref={cardRef} h={h} year={year} currency={currency} address={address} />
          <button
            onClick={save}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full bg-paper-2 px-4 py-2.5 text-sm ring-1 ring-rule transition-[transform,box-shadow] duration-300 ease-[var(--ease-spring)] hover:ring-ink-3 active:scale-[0.98] disabled:opacity-55"
          >
            <DownloadSimple size={18} weight="light" /> {busy ? "Saving…" : "Save card"}
          </button>
        </div>
      )}
    </section>
  );
}
