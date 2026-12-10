import { money } from "@/lib/format";

export default function Notes({ report, pnl, currency, truncated }) {
  const t = report.totals;
  return (
    <section aria-labelledby="notes-title" className="grid gap-8 py-4 text-sm text-ink-2 md:grid-cols-2">
      <div>
        <h3 id="notes-title" className="text-[15px] font-semibold text-ink">
          How these numbers are made
        </h3>
        <ul className="mt-3 space-y-2 leading-relaxed">
          <li>Every swap is a sale of the token you sent and a purchase of the token you got.</li>
          <li>The sale price is the swap&apos;s value at the minute it happened, from CoinGecko&apos;s onchain trade data. That covers small and new tokens with no listed price.</li>
          <li>Cost is matched first-in, first-out against what you bought earlier in {report.year}.</li>
          <li>
            Tokens you held before {report.year} use CoinGecko&apos;s average buy price for your wallet, converted at the 1 January rate. These rows say &quot;est. cost&quot;.
          </li>
          {currency === "sol" ? (
            <li>In SOL view, SOL is the money: swapping SOL in or out adds no gain, and everything else (stablecoins too) is measured against SOL at the minute of the swap. A token that rose in dollars can still show a loss here if SOL rose faster.</li>
          ) : (
            <>
              <li>USDC, USDT and PYUSD count as cash, so swapping into or out of them adds no gain or loss on the stablecoin itself.</li>
              <li>Each amount is converted to {currency.toUpperCase()} at that day&apos;s rate.</li>
            </>
          )}
          <li>Network fees aren&apos;t included yet.</li>
        </ul>
      </div>
      <div>
        <h3 className="text-[15px] font-semibold text-ink">Things to check</h3>
        <ul className="mt-3 space-y-2 leading-relaxed">
          {t.unknown > 0 && <li>{t.unknown} sales had no cost we could find, so their full sale value counts as gain. If you received those tokens from an exchange or airdrop, add the real cost with your accountant.</li>}
          {t.unpriced > 0 && <li>{t.unpriced} swaps had no USD price and were left out.</li>}
          {truncated && <li>This wallet trades a lot. Some 30-day stretches hit our 3,000-trade limit, so the report may be missing trades.</li>}
          {pnl?.totals && (
            <li>
              Cross-check: CoinGecko puts this wallet&apos;s all-time realised profit at {money(pnl.totals.realizedUsd, "usd", { signed: true })}. That figure covers every year and measures profit differently, so it won&apos;t match the {report.year} number above. It&apos;s a sanity check, not a second answer.
            </li>
          )}
          <li>This is a record of your trades, not tax advice. Rules differ by country. In Nigeria, for example, net gains on digital assets are taxed from 2026.</li>
        </ul>
      </div>
    </section>
  );
}
