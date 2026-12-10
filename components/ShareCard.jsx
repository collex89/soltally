import { forwardRef } from "react";
import Rosette from "./Rosette";
import { money } from "@/lib/format";
import { short } from "@/lib/gains";

// The shareable "banknote". Shows totals only, never individual trades.
const ShareCard = forwardRef(function ShareCard({ report, currency, address, serial, hash }, ref) {
  const t = report.totals;
  return (
    <div
      ref={ref}
      className="relative w-[340px] overflow-hidden rounded-[1.5rem] bg-note p-6 text-on-note"
      style={{ fontFamily: "var(--font-geist-sans)" }}
    >
      <div className="pointer-events-none absolute -right-16 -top-16 opacity-60">
        <Rosette months={report.months} seed={hash} size={240} animate={false} />
      </div>
      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold tracking-tight">SolTally</span>
          <span className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-[11px] tracking-wider text-serial">{serial}</span>
        </div>
        <p className="mt-16 text-xs text-on-note-2">My {report.year} on Solana</p>
        <p className={`mt-1 text-4xl font-semibold leading-none tracking-[-0.03em] tnum ${t.net < 0 ? "text-[#f6b3b6]" : ""}`}>
          {money(t.net, currency, { signed: true, compact: true })}
        </p>
        <div className="mt-5 grid grid-cols-3 gap-3 text-[11px] text-on-note-2">
          <div>
            Sales
            <div className="mt-0.5 text-sm font-medium text-on-note tnum">{t.sales}</div>
          </div>
          <div>
            Tokens
            <div className="mt-0.5 text-sm font-medium text-on-note tnum">{t.tokensSold}</div>
          </div>
          <div>
            Wallet
            <div className="mt-0.5 font-mono text-sm text-on-note">{short(address)}</div>
          </div>
        </div>
        <p className="mt-6 border-t border-on-note/20 pt-3 text-[10px] text-on-note-2">
          Every swap priced to the minute · Prices by CoinGecko · soltally
        </p>
      </div>
    </div>
  );
});

export default ShareCard;
