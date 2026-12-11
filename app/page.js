"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { WarningCircle } from "@phosphor-icons/react";
import WalletButton from "@/components/WalletButton";
import ReportForm, { YEARS } from "@/components/ReportForm";
import Progress from "@/components/Progress";
import SummaryPlate from "@/components/SummaryPlate";
import MonthChart from "@/components/MonthChart";
import TokenTable from "@/components/TokenTable";
import Ledger from "@/components/Ledger";
import Actions from "@/components/Actions";
import Notes from "@/components/Notes";
import DeadTokens from "@/components/DeadTokens";
import Rosette from "@/components/Rosette";
import { computeReport, computeWrap, makeRateLookup, yearWindows } from "@/lib/gains";
import YearWrap from "@/components/YearWrap";
import Hindsight from "@/components/Hindsight";
import { reportFingerprint, serialFromHash, sha256Hex, money } from "@/lib/format";
import { SAMPLE_WALLET, SPECIMEN } from "@/lib/sample";

async function getJson(url) {
  const res = await fetch(url);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong. Try again.");
  return json;
}

// True if the wallet has at least one swap in the year. Walks the year's
// windows newest first and stops at the first window with a trade.
async function hasSwapsIn(address, year) {
  for (const w of [...yearWindows(year)].reverse()) {
    const j = await getJson(`/api/trades?address=${address}&from=${w.from}&to=${w.to}`);
    if (j.trades.length) return true;
  }
  return false;
}

function Specimen() {
  const t = SPECIMEN.totals;
  return (
    <div className="rounded-[2rem] bg-note-2/90 p-1.5 ring-1 ring-note-2 md:rotate-[1.5deg]">
      <div className="relative overflow-hidden rounded-[calc(2rem-0.375rem)] bg-note p-6 text-on-note">
        <div className="pointer-events-none absolute -bottom-28 -right-28 opacity-40">
          <Rosette months={SPECIMEN.months} seed="5f0c3a9e71d2b48a06e1c37f92ab4d10" size={300} animate={false} title="" />
        </div>
        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="rounded-full border border-on-note/30 px-2.5 py-0.5 text-[11px] uppercase tracking-[0.14em] text-on-note-2">
              Specimen
            </span>
            <span className="rounded-md bg-paper-2 px-2 py-0.5 font-mono text-[12px] tracking-wider text-serial">ST 5F 0C3A 9E71</span>
          </div>
          <p className="mt-14 text-sm text-on-note-2">Net realised gain · {SPECIMEN.year}</p>
          <p className="mt-2 whitespace-nowrap text-[clamp(2rem,8.5vw,3rem)] font-semibold leading-none tracking-[-0.035em] tnum">{money(t.net, SPECIMEN.currency, { signed: true })}</p>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-xs text-on-note-2">
            <div>
              <dt>Gains</dt>
              <dd className="mt-1 text-sm font-medium text-on-note tnum">{money(t.gains, SPECIMEN.currency)}</dd>
            </div>
            <div>
              <dt>Losses</dt>
              <dd className="mt-1 text-sm font-medium text-on-note tnum">{money(t.losses, SPECIMEN.currency)}</dd>
            </div>
            <div>
              <dt>Sales</dt>
              <dd className="mt-1 text-sm font-medium text-on-note tnum">{t.sales}</dd>
            </div>
            <div>
              <dt>Tokens sold</dt>
              <dd className="mt-1 text-sm font-medium text-on-note tnum">{t.tokensSold}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [run, setRun] = useState(null); // { address, year, currency, sample }
  const [stage, setStage] = useState("idle"); // idle | trades | prices | done | error
  const [progress, setProgress] = useState({ done: 0, trades: 0, windows: [] });
  const [result, setResult] = useState(null);
  const [view, setView] = useState("usd"); // currency the report is shown in
  const [switching, setSwitching] = useState(false);
  const raw = useRef(null); // { trades, pnl, tokens, truncated, rates: { [cur]: json } }
  const [error, setError] = useState("");
  const [otherYears, setOtherYears] = useState(null); // null = checking, [] = none, [2025, ...]
  const [form, setForm] = useState({ key: 0, initial: undefined }); // remounts the form when a hint picks a year
  const reportRef = useRef(null);
  const runId = useRef(0);

  // Compute (or recompute) the report in a given currency from the trades we already have.
  async function showIn(cur) {
    const r = raw.current;
    if (!r) return;
    if (!r.rates[cur]) r.rates[cur] = await getJson(`/api/rates?currency=${cur}&year=${r.year}`);
    const rates = r.rates[cur];
    const report = computeReport({
      trades: r.trades,
      rateFor: makeRateLookup(rates.rates, rates.flat),
      avgBuyUsd: r.pnl?.avgBuyUsd || {},
      year: r.year,
      tokens: r.tokens,
      unit: cur,
    });
    const hash = await sha256Hex(reportFingerprint(report, { address: r.address, currency: cur }));
    // Today's USD -> view rate, for values "now" (dead tokens still held).
    const rateNow = makeRateLookup(rates.rates, rates.flat)(new Date().toISOString().slice(0, 10));
    const rateFor = makeRateLookup(rates.rates, rates.flat);
    const wrap = computeWrap({ trades: r.trades, rateFor, year: r.year, unit: cur, tokens: r.tokens });
    setResult({ report, wrap, rateFor, trades: r.trades, pnl: r.pnl, tokens: r.tokens, truncated: r.truncated, hash, serial: serialFromHash(hash), rateNow });
    setView(cur);
    // A view with no sales (in either currency) gets a hint about other years.
    if (report.totals.sales === 0 && r.otherYearsChecked !== true) {
      r.otherYearsChecked = true;
      findOtherYears(r.address, r.year, runId.current);
    }
  }

  // Look for the other selectable years that do have swaps.
  async function findOtherYears(address, year, id) {
    setOtherYears(null);
    const years = YEARS.filter((y) => y !== year);
    const found = await Promise.all(years.map((y) => hasSwapsIn(address, y).catch(() => false)));
    if (id === runId.current) setOtherYears(years.filter((_, i) => found[i]));
  }

  function buildYear(year) {
    const next = { ...run, year };
    setForm((f) => ({ key: f.key + 1, initial: next }));
    build(next);
  }

  async function switchView(cur) {
    if (cur === view || switching) return;
    setSwitching(true);
    try {
      await showIn(cur);
    } catch {
      setError("Couldn't load rates for that view. Try again.");
    } finally {
      setSwitching(false);
    }
  }

  async function build({ address, year, currency, sample = false }) {
    const id = ++runId.current;
    const alive = () => id === runId.current;
    setRun({ address, year, currency, sample });
    setResult(null);
    setError("");
    const windows = yearWindows(year);
    setProgress({ done: 0, trades: 0, windows });
    setStage("trades");
    requestAnimationFrame(() => reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

    try {
      // Start the side lookups while trades load.
      const ratesP = getJson(`/api/rates?currency=${currency}&year=${year}`);
      const pnlP = getJson(`/api/pnl?address=${address}`).catch(() => null);

      const trades = [];
      let truncated = false;
      let done = 0;
      const queue = [...windows];
      async function worker() {
        while (queue.length) {
          const w = queue.shift();
          const j = await getJson(`/api/trades?address=${address}&from=${w.from}&to=${w.to}`);
          if (!alive()) return;
          trades.push(...j.trades);
          truncated ||= j.truncated;
          done++;
          setProgress((p) => ({ ...p, done, trades: trades.length }));
        }
      }
      await Promise.all([worker(), worker(), worker()]);
      if (!alive()) return;

      setStage("prices");
      const [rates, pnl] = await Promise.all([ratesP, pnlP]);
      const mints = [...new Set(trades.flatMap((t) => [t.from, t.to]))];
      const meta = mints.length ? await getJson(`/api/tokens?addresses=${mints.join(",")}`).catch(() => ({ tokens: {} })) : { tokens: {} };
      if (!alive()) return;

      raw.current = { address, year, trades, pnl, tokens: meta.tokens, truncated, rates: { [currency]: rates } };
      await showIn(currency);
      if (!alive()) return;
      setStage("done");
    } catch (e) {
      if (!alive()) return;
      setError(e.message || "Something went wrong.");
      setStage("error");
    }
  }

  const busy = stage === "trades" || stage === "prices";

  return (
    <div className="relative z-10">
      <header className="bg-note text-on-note">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-on-note/10 ring-1 ring-on-note/20">
              <Rosette months={[1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1, 1]} seed="0f4c45c0262d17806d10211eeef2ec00" size={26} animate={false} title="" />
            </span>
            <span className="text-[17px] font-semibold tracking-[-0.02em]">SolTally</span>
          </Link>
          <WalletButton />
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-14 sm:px-6 md:grid-cols-12 md:pt-20 lg:gap-16">
          <div className="md:col-span-7">
            <h1 className="max-w-[16ch] text-[clamp(2.25rem,5vw,3.75rem)] font-semibold leading-[1.02] tracking-[-0.035em] [text-wrap:balance]">
              What did your Solana trades really make this year?
            </h1>
            <p className="mt-5 max-w-[56ch] text-[17px] leading-relaxed text-ink-2">
              Paste a wallet. SolTally prices every swap at the minute it happened, including the small tokens most tax apps show as zero, and converts each one to your currency at that day&apos;s rate.
            </p>
            <div className="mt-8">
              <ReportForm key={form.key} initial={form.initial} onSubmit={build} onSample={(o) => build({ address: SAMPLE_WALLET, sample: true, ...o })} busy={busy} />
            </div>
          </div>
          <div className="md:col-span-5 md:pt-6">
            <Specimen />
            <ul className="mt-8 space-y-3 text-sm text-ink-2">
              <li><span className="font-medium text-ink">Priced to the minute.</span> Each swap uses the DEX price at the moment it filled, even for tokens that have since died.</li>
              <li><span className="font-medium text-ink">Your currency.</span> Naira, dollars, euros, pounds and 14 more at each day&apos;s rate, or flip the report to SOL.</li>
              <li><span className="font-medium text-ink">Every number has a receipt.</span> Each sale links to its transaction on Solscan.</li>
            </ul>
          </div>
        </section>

        <div ref={reportRef} className="scroll-mt-6">
          {stage !== "idle" && (
            <section aria-label="Your report" className="mx-auto max-w-6xl space-y-5 px-4 pb-24 sm:px-6">
              {busy && <Progress windows={progress.windows} done={progress.done} trades={progress.trades} stage={stage} />}

              {stage === "error" && (
                <div role="alert" className="flex items-start gap-3 rounded-[1.5rem] bg-loss/[0.07] p-5 text-sm ring-1 ring-loss/20">
                  <WarningCircle size={22} weight="light" className="shrink-0 text-loss-ink" />
                  <div>
                    <p className="font-medium text-loss-ink">The report couldn&apos;t be built.</p>
                    <p className="mt-1 text-ink-2">{error}</p>
                    <button onClick={() => run && build(run)} className="mt-3 text-note underline">
                      Try again
                    </button>
                  </div>
                </div>
              )}

              {stage === "done" && result && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-ink-2">
                    Showing amounts in <span className="font-medium text-ink">{view === "sol" ? "SOL" : view.toUpperCase()}</span>
                    {view === "sol" ? ", so gains are measured against holding SOL." : "."}
                  </p>
                  <div role="radiogroup" aria-label="Show amounts in" className="flex gap-1 rounded-full bg-paper-3 p-1 ring-1 ring-rule">
                    {[run.currency === "sol" ? "usd" : run.currency, "sol"].map((c) => (
                      <button
                        key={c}
                        role="radio"
                        aria-checked={view === c}
                        disabled={switching}
                        onClick={() => switchView(c)}
                        className={`rounded-full px-4 py-1.5 text-sm transition-colors duration-300 ease-[var(--ease-spring)] disabled:cursor-wait ${
                          view === c ? "bg-note text-on-note shadow-[0_2px_6px_rgba(11,58,53,0.25)]" : "text-ink-2 hover:text-ink"
                        }`}
                      >
                        {c === "sol" ? "SOL" : `${c.toUpperCase()} (local)`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {stage === "done" && result && result.report.totals.sales === 0 && (
                <div className="rounded-[1.5rem] bg-paper-2 p-6 text-sm ring-1 ring-rule">
                  {view === "sol" ? (
                    <>
                      <p className="font-medium">No sales in SOL for {run.year}.</p>
                      <p className="mt-1 max-w-[70ch] text-ink-2">
                        Measured in SOL, none of this wallet&apos;s {result.report.swaps} swaps in {run.year} is a sale. They spent SOL to buy tokens, and spending SOL is neither a gain nor a loss when SOL is the unit. A gain or loss appears here once those tokens are sold. Switch to{" "}
                        <button onClick={() => switchView(run.currency === "sol" ? "usd" : run.currency)} className="text-note underline">
                          {(run.currency === "sol" ? "usd" : run.currency).toUpperCase()}
                        </button>{" "}
                        to see the SOL you spent counted as sold.
                      </p>
                    </>
                  ) : result.report.swaps === 0 ? (
                    <>
                      <p className="font-medium">No swaps in {run.year}.</p>
                      <p className="mt-1 max-w-[70ch] text-ink-2">
                        CoinGecko has no swaps for this wallet in {run.year}. Transfers, bridges and staking aren&apos;t trades, so they never count as sales.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium">No sales found for {run.year}.</p>
                      <p className="mt-1 max-w-[70ch] text-ink-2">
                        CoinGecko has {result.report.swaps} swaps for this wallet in {run.year}, and none of them sold a token other than a stablecoin.
                      </p>
                    </>
                  )}
                  <p className="mt-3 text-ink-2" aria-live="polite">
                    {otherYears === null ? (
                      "Checking other years for swaps…"
                    ) : otherYears.length ? (
                      <>
                        This wallet has swaps in{" "}
                        {otherYears.map((y, i) => (
                          <span key={y}>
                            {i > 0 && (i === otherYears.length - 1 ? " and " : ", ")}
                            <button onClick={() => buildYear(y)} disabled={busy} className="font-medium text-note underline disabled:cursor-wait">
                              {y}
                            </button>
                          </span>
                        ))}
                        . Pick a year to build that report.
                      </>
                    ) : (
                      `No swaps in ${YEARS.filter((y) => y !== run.year).join(" or ")} either. Check the address.`
                    )}
                  </p>
                </div>
              )}

              {stage === "done" && result && result.report.totals.sales > 0 && (
                <>
                  <SummaryPlate report={result.report} currency={view} address={run.address} serial={result.serial} hash={result.hash} sample={run.sample} />
                  <div className="grid gap-5 lg:grid-cols-5">
                    <div className="lg:col-span-3">
                      <MonthChart months={result.report.months} currency={view} year={run.year} />
                    </div>
                    <div className="rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06] lg:col-span-2">
                      <div className="h-full rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">
                        <h3 className="text-[15px] font-semibold">The year in four lines</h3>
                        <dl className="mt-4 divide-y divide-rule text-sm">
                          {[
                            ["Total sold for", money(result.report.totals.proceeds, view)],
                            ["Total cost", money(result.report.totals.cost, view)],
                            ["Swaps read", result.report.swaps.toLocaleString("en")],
                            ["Small tokens priced from their pool", `${result.report.totals.unlisted} of ${result.report.totals.tokensSold}`],
                          ].map(([k, v]) => (
                            <div key={k} className="flex items-baseline justify-between gap-4 py-3">
                              <dt className="text-ink-2">{k}</dt>
                              <dd className="font-medium tnum">{v}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </div>
                  </div>
                  <YearWrap wrap={result.wrap} currency={view} address={run.address} hash={result.hash} trades={result.trades} rateFor={result.rateFor} />
                  <Hindsight disposals={result.report.disposals} tokens={result.tokens} currency={view} rateNow={result.rateNow} address={run.address} year={run.year} />
                  <TokenTable tokens={result.report.tokens} currency={view} />
                  <Ledger disposals={result.report.disposals} tokens={result.tokens} currency={view} />
                  <DeadTokens address={run.address} currency={view} rateNow={result.rateNow} />
                  <Actions report={result.report} currency={view} address={run.address} serial={result.serial} hash={result.hash} tokens={result.tokens} />
                  <Notes report={result.report} pnl={result.pnl} currency={view} truncated={result.truncated} />
                </>
              )}

              {stage === "done" && result && result.report.totals.sales === 0 && (
                <YearWrap wrap={result.wrap} currency={view} address={run.address} hash={result.hash} trades={result.trades} rateFor={result.rateFor} />
              )}
              {stage === "done" && result && result.report.totals.sales === 0 && <DeadTokens address={run.address} currency={view} rateNow={result.rateNow} />}
            </section>
          )}
        </div>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-ink-3 sm:px-6">
          <p>
            Prices and trades by{" "}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline">
              CoinGecko API
            </a>
            . Not tax advice.
          </p>
          <p>
            Built by Collins Ugwu ·{" "}
            <a href="https://x.com/collex89" target="_blank" rel="noreferrer" className="underline">
              @collex89
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
