"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, ArrowRight } from "@phosphor-icons/react";
import { amount, dateTime, money } from "@/lib/format";
import { BASIS_LABEL, short } from "@/lib/gains";
import { Sign } from "./TokenTable";

const FILTERS = [
  { id: "all", label: "All sales" },
  { id: "loss", label: "Losses" },
  { id: "gain", label: "Gains" },
  { id: "est", label: "Estimated cost" },
];

export default function Ledger({ disposals, tokens, currency }) {
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(40);

  const rows = useMemo(() => {
    const r = [...disposals].reverse();
    if (filter === "loss") return r.filter((d) => d.gainLocal < 0);
    if (filter === "gain") return r.filter((d) => d.gainLocal > 0);
    if (filter === "est") return r.filter((d) => d.basis !== "fifo");
    return r;
  }, [disposals, filter]);

  const sym = (m) => tokens[m]?.symbol || short(m);

  return (
    <section aria-labelledby="ledger-title" className="rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06]">
      <div className="rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="ledger-title" className="text-[15px] font-semibold">
            Every sale
          </h3>
          <div role="tablist" aria-label="Filter sales" className="flex flex-wrap gap-1 rounded-full bg-paper-3 p-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => {
                  setFilter(f.id);
                  setLimit(40);
                }}
                className={`rounded-full px-3 py-1.5 text-xs transition-colors duration-300 ease-[var(--ease-spring)] ${
                  filter === f.id ? "bg-paper-2 text-ink shadow-[0_1px_3px_rgba(16,33,30,0.12)]" : "text-ink-2 hover:text-ink"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-paper px-4 py-6 text-center text-sm text-ink-2">Nothing in this view.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-rule text-left text-xs text-ink-3">
                  <th scope="col" className="py-2 font-medium">Date (UTC)</th>
                  <th scope="col" className="py-2 font-medium">Swap</th>
                  <th scope="col" className="py-2 text-right font-medium">Sold for</th>
                  <th scope="col" className="py-2 text-right font-medium">Cost</th>
                  <th scope="col" className="py-2 text-right font-medium">Gain / loss</th>
                  <th scope="col" className="py-2 pl-3 font-medium"><span className="sr-only">Transaction</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, limit).map((d) => (
                  <tr key={d.id} className="border-b border-rule/60 last:border-0">
                    <td className="whitespace-nowrap py-2.5 pr-3 tnum text-ink-2">{dateTime(d.ts)}</td>
                    <td className="py-2.5 pr-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="tnum">{amount(d.amount)}</span>
                        <span className="font-medium">{sym(d.mint)}</span>
                        <ArrowRight size={12} weight="light" className="text-ink-3" />
                        <span className="text-ink-2">{sym(d.gotMint)}</span>
                      </span>
                      {d.basis !== "fifo" && (
                        <span className="ml-2 rounded-full bg-amber/10 px-2 py-0.5 text-[11px] text-amber" title={BASIS_LABEL[d.basis]}>
                          {d.basis.includes("unknown") ? "no cost found" : "est. cost"}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right tnum text-ink-2">{money(d.proceedsLocal, currency)}</td>
                    <td className="py-2.5 text-right tnum text-ink-2">{money(d.costLocal, currency)}</td>
                    <td className="py-2.5 text-right">
                      <Sign v={d.gainLocal} currency={currency} />
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <a
                        href={`https://solscan.io/tx/${d.tx}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-xs text-note hover:underline"
                        aria-label="Open this transaction on Solscan"
                      >
                        Solscan <ArrowUpRight size={12} weight="light" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > limit && (
          <button onClick={() => setLimit((l) => l + 80)} className="mt-4 text-sm text-note underline decoration-note/40 hover:decoration-note">
            Show more ({rows.length - limit} left)
          </button>
        )}
      </div>
    </section>
  );
}
