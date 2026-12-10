import Rosette from "./Rosette";
import { money } from "@/lib/format";
import { short } from "@/lib/gains";

export default function SummaryPlate({ report, currency, address, serial, hash, sample }) {
  const t = report.totals;
  const C = currency.toUpperCase();
  const tone = t.net > 0 ? "text-on-note" : t.net < 0 ? "text-[#f6b3b6]" : "text-on-note";

  return (
    <section aria-labelledby="summary-title" className="press-in rounded-[2rem] bg-note-2/90 p-1.5 ring-1 ring-note-2">
      <div className="relative overflow-hidden rounded-[calc(2rem-0.375rem)] bg-note text-on-note shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
        {/* fine guilloche lines across the plate */}
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.10]" preserveAspectRatio="none" viewBox="0 0 400 200">
          {Array.from({ length: 14 }, (_, i) => (
            <path
              key={i}
              d={`M0 ${20 + i * 12} C 100 ${8 + i * 12}, 140 ${36 + i * 12}, 200 ${20 + i * 12} S 320 ${4 + i * 12}, 400 ${20 + i * 12}`}
              stroke="#cfe5dc"
              strokeWidth="0.4"
              fill="none"
            />
          ))}
        </svg>

        <div className="relative grid gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="summary-title" className="text-sm text-on-note-2">
                Net realised gain · {report.year}
                {sample ? " · sample wallet" : ""}
              </h2>
              <span className="rounded-md bg-paper-2 px-2 py-0.5 font-mono text-[13px] tracking-wider text-serial tnum" title={hash ? `Report fingerprint sha256:${hash}` : undefined}>
                {serial}
              </span>
            </div>

            <p className={`mt-3 whitespace-nowrap text-[clamp(1.9rem,8vw,4.25rem)] font-semibold leading-none tracking-[-0.035em] tnum ${tone}`}>
              {money(t.net, currency, { signed: true })}
            </p>

            <dl className="mt-7 grid max-w-xl grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              {[
                ["Gains", money(t.gains, currency)],
                ["Losses", money(t.losses, currency)],
                ["Sales", t.sales.toLocaleString("en")],
                ["Tokens sold", t.tokensSold.toLocaleString("en")],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-on-note-2">{k}</dt>
                  <dd className="mt-1 text-[15px] font-medium tnum">{v}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-7 max-w-xl text-[13px] leading-relaxed text-on-note-2">
              Wallet <span className="font-mono">{short(address)}</span> ·{" "}
              {currency === "sol" ? "measured in SOL at the minute of each swap" : `${C} at each day's rate`} · FIFO
              {t.estimated > 0 && (
                <>
                  {" "}· {t.estimated} of {t.sales} sales use an estimated cost (bought before {report.year})
                </>
              )}
              {" "}· Prices by{" "}
              <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline">
                CoinGecko
              </a>
            </p>
          </div>

          <div className="mx-auto md:mx-0">
            <Rosette months={report.months} seed={hash} size={220} />
          </div>
        </div>
      </div>
    </section>
  );
}
