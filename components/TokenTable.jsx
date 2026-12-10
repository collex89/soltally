"use client";

import { useMemo, useState } from "react";
import { CaretUp, CaretDown } from "@phosphor-icons/react";
import { money } from "@/lib/format";

const COLS = [
  { key: "symbol", label: "Token", align: "left" },
  { key: "sales", label: "Sales", align: "right" },
  { key: "proceedsLocal", label: "Sold for", align: "right" },
  { key: "costLocal", label: "Cost", align: "right" },
  { key: "gainLocal", label: "Gain / loss", align: "right" },
];

function Sign({ v, currency }) {
  return (
    <span className={`font-medium tnum ${v > 0 ? "text-gain-ink" : v < 0 ? "text-loss-ink" : "text-ink-2"}`}>
      {money(v, currency, { signed: true })}
    </span>
  );
}

export default function TokenTable({ tokens, currency }) {
  const [sort, setSort] = useState({ key: "gainLocal", dir: "abs" });
  const [all, setAll] = useState(false);

  const rows = useMemo(() => {
    const r = [...tokens];
    r.sort((a, b) => {
      if (sort.dir === "abs") return Math.abs(b[sort.key]) - Math.abs(a[sort.key]);
      const av = a[sort.key];
      const bv = b[sort.key];
      const c = typeof av === "string" ? av.localeCompare(bv) : av - bv;
      return sort.dir === "asc" ? c : -c;
    });
    return r;
  }, [tokens, sort]);

  const shown = all ? rows : rows.slice(0, 12);

  return (
    <section aria-labelledby="tokens-title" className="rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06]">
      <div className="rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="tokens-title" className="text-[15px] font-semibold">
            By token
          </h3>
          <span className="text-xs text-ink-3">{tokens.length} tokens sold this year</span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-rule text-xs text-ink-3">
                {COLS.map((c) => {
                  const active = sort.key === c.key;
                  return (
                    <th key={c.key} scope="col" className={`py-2 font-medium ${c.align === "right" ? "text-right" : "text-left"}`} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                      <button
                        onClick={() =>
                          setSort((s) => ({ key: c.key, dir: s.key === c.key && s.dir === "desc" ? "asc" : "desc" }))
                        }
                        className={`inline-flex items-center gap-1 hover:text-ink ${active ? "text-ink" : ""}`}
                      >
                        {c.label}
                        {active && sort.dir === "asc" ? <CaretUp size={12} /> : active && sort.dir === "desc" ? <CaretDown size={12} /> : null}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.mint} className="border-b border-rule/60 last:border-0">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      {t.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={t.image} alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-full bg-paper-3 object-cover" loading="lazy" />
                      ) : (
                        <span className="h-[22px] w-[22px] rounded-full bg-paper-3 ring-1 ring-rule" />
                      )}
                      <a
                        href={`https://solscan.io/token/${t.mint}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium hover:underline"
                        title={t.name}
                      >
                        {t.symbol}
                      </a>
                      {t.listed === false && (
                        <span className="rounded-full bg-note/10 px-2 py-0.5 text-[11px] text-note" title="Not listed as a coin on CoinGecko. Priced from its DEX pool at the minute you traded.">
                          Unlisted · pool-priced
                        </span>
                      )}
                      {t.estimated > 0 && (
                        <span className="rounded-full bg-amber/10 px-2 py-0.5 text-[11px] text-amber" title="Some sales use an estimated cost basis">
                          est. cost
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 text-right tnum text-ink-2">{t.sales}</td>
                  <td className="py-2.5 text-right tnum text-ink-2">{money(t.proceedsLocal, currency)}</td>
                  <td className="py-2.5 text-right tnum text-ink-2">{money(t.costLocal, currency)}</td>
                  <td className="py-2.5 text-right">
                    <Sign v={t.gainLocal} currency={currency} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 12 && (
          <button onClick={() => setAll((a) => !a)} className="mt-4 text-sm text-note underline decoration-note/40 hover:decoration-note">
            {all ? "Show fewer" : `Show all ${rows.length} tokens`}
          </button>
        )}
      </div>
    </section>
  );
}

export { Sign };
