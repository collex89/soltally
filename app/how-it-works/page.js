import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";

export const metadata = {
  title: "How SolTally works: features, method and docs",
  description:
    "How SolTally prices every Solana swap at the minute it happened, matches costs, converts to your currency, and what the year wrap, Hindsight and dead-token finder do.",
};

const TOC = [
  ["steps", "The short version"],
  ["features", "Features"],
  ["method", "How the numbers work"],
  ["data", "Where the data comes from"],
  ["safety", "Safety and privacy"],
  ["limits", "Limits"],
  ["faq", "Questions"],
  ["developers", "For developers"],
];

const STEPS = [
  ["Paste a wallet", "Paste any Solana address, or connect Phantom, Solflare or Backpack to fill it in. SolTally only reads. You never type a seed phrase."],
  ["Pick a year and a currency", "Choose one of 18 currencies, including naira, dollars, euros and pounds. Or measure the whole year in SOL."],
  ["SolTally reads your swaps", "It pulls the year's swaps from CoinGecko's onchain data, 30 days at a time. A busy wallet takes 20 to 40 seconds."],
  ["Read your report", "You get the net gain or loss, every sale linked to Solscan, a chart by month, and a CSV for your accountant."],
];

const FEATURES = [
  {
    name: "Every swap priced to the minute",
    body: "SolTally takes each swap's price from the DEX pool at the minute it filled. Memecoins, pump.fun launches and tokens that died last week get a real price. Most tax apps record them at $0.",
  },
  {
    name: "Your currency, at that day's rate",
    body: "Each sale converts at the exchange rate on the day you made it. A sale in March uses March's rate, and a sale in October uses October's.",
  },
  {
    name: "The SOL view",
    body: "Flip one switch and SOL becomes the unit. A positive number means your trades beat holding SOL for the year.",
  },
  {
    name: "Year wrap",
    body: "Money in, money out, your busiest month and your most traded token. You can save it as a card, with or without the PnL line.",
  },
  {
    name: "Hindsight",
    body: "SolTally prices every token you sold again at today's price. You see the tokens you sold too early, what you left on the table, and the losses you dodged by getting out.",
  },
  {
    name: "Dead tokens",
    body: "SolTally lists tokens in your wallet with no market or down more than 90%. Each one locks about 0.002 SOL of rent. Burn them and close the accounts in one transaction to get that SOL back.",
  },
  {
    name: "CSV and share card",
    body: "Download every sale as a CSV for an accountant or a tax app. Or save a card with your result and the report's serial number.",
  },
  {
    name: "Stamp on Solana",
    body: "Your wallet signs a memo transaction that writes the report's serial and fingerprint on mainnet. Anyone can check it later. It costs about 0.000005 SOL.",
  },
];

const ENDPOINTS = [
  ["/onchain/networks/solana/wallets/{address}/trades", "Every swap in the year, read in 30-day windows. Each trade comes with its time, tokens, amounts and USD value at that minute. SolTally builds the report from these."],
  ["/onchain/wallets/{address}/pnl", "Your average buy price per token. SolTally uses it as the cost for tokens you held before the year started."],
  ["/onchain/networks/solana/tokens/multi/{addresses}", "Token names, symbols and logos, whether CoinGecko lists the token, and today's price. Dead tokens and Hindsight both use it."],
  ["/coins/bitcoin/market_chart/range", "Daily exchange rates for the year, from USD to your currency or to SOL."],
];

const FAQ = [
  [
    "Is this tax advice?",
    "No. SolTally records your trades and works out the gain or loss on each one. It doesn't calculate tax owed, and tax rules differ by country. Take the CSV to an accountant or a tax app.",
  ],
  [
    "Why doesn't my tax app match SolTally?",
    "Two usual reasons. Your app may price pool-only tokens at zero, which turns a sale into a pure gain or a buy into a pure loss. It may also match costs another way, such as average cost instead of first in, first out.",
  ],
  [
    "Does it cost anything?",
    "The report is free. The stamp costs a Solana network fee of about 0.000005 SOL. Burn-and-close pays you, since closing each empty account returns its rent.",
  ],
  [
    "Can I look up someone else's wallet?",
    "Yes. Solana wallets are public, so any address works. Only the owner can sign a stamp or close accounts, because those need the wallet's approval.",
  ],
  [
    "What does \"est. cost\" mean?",
    "You held some of that token before the year began, so SolTally couldn't see the purchase. It used CoinGecko's average buy price for your wallet instead. Treat those rows as a close estimate.",
  ],
  [
    "Why did my report take a while?",
    "SolTally reads the year in 30-day windows and fetches token data and exchange rates for each. The year wrap also reads your transfers from Solana, which adds a few seconds for a busy wallet.",
  ],
];

function Card({ children, className = "" }) {
  return (
    <div className={`rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06] ${className}`}>
      <div className="h-full rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">{children}</div>
    </div>
  );
}

function Section({ id, title, intro, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
      <h2 id={`${id}-title`} className="text-[clamp(1.4rem,2.6vw,1.75rem)] font-semibold tracking-[-0.025em]">
        {title}
      </h2>
      {intro && <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-ink-2">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Rule({ term, children }) {
  return (
    <div className="grid gap-1 border-t border-rule py-4 first:border-t-0 first:pt-0 md:grid-cols-[13rem_1fr] md:gap-6">
      <h3 className="text-sm font-semibold">{term}</h3>
      <div className="max-w-[62ch] space-y-2 text-sm leading-relaxed text-ink-2">{children}</div>
    </div>
  );
}

const code = "rounded bg-ink/[0.06] px-1.5 py-0.5 font-mono text-[12.5px] text-ink";

export default function HowItWorks() {
  return (
    <div className="relative z-10">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 md:pt-20">
        <div className="max-w-[46rem]">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-note">How it works</p>
          <h1 className="mt-3 text-[clamp(2.25rem,5vw,3.5rem)] font-semibold leading-[1.03] tracking-[-0.035em] [text-wrap:balance]">
            What SolTally does with your wallet
          </h1>
          <p className="mt-5 max-w-[58ch] text-[17px] leading-relaxed text-ink-2">
            You paste a Solana wallet and pick a year. SolTally reads every swap that wallet made, prices each one at the minute it filled, and adds them up into a gain or loss in your currency.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/" className="inline-flex items-center rounded-full bg-note px-5 py-2.5 text-sm font-medium text-on-note transition-transform duration-300 ease-[var(--ease-spring)] active:scale-[0.98]">
              Open SolTally
            </Link>
            <a href="https://youtu.be/0QyNfUjMWjM" target="_blank" rel="noreferrer" className="inline-flex items-center rounded-full bg-paper-2 px-5 py-2.5 text-sm ring-1 ring-rule transition-[box-shadow] hover:ring-ink-3">
              Watch the 2:44 demo
            </a>
          </div>
        </div>

        <div className="mt-16 grid gap-12 lg:grid-cols-[12rem_1fr] lg:gap-14">
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-6">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-3">On this page</p>
              <ul className="mt-3 space-y-2 text-sm">
                {TOC.map(([id, label]) => (
                  <li key={id}>
                    <a href={`#${id}`} className="text-ink-2 transition-colors hover:text-note">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <div className="min-w-0 space-y-20">
            <Section id="steps" title="The short version">
              <ol className="grid gap-4 sm:grid-cols-2">
                {STEPS.map(([name, body], i) => (
                  <li key={name}>
                    <Card>
                      <span className="font-mono text-xs text-serial">0{i + 1}</span>
                      <h3 className="mt-2 text-[15px] font-semibold">{name}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{body}</p>
                    </Card>
                  </li>
                ))}
              </ol>
            </Section>

            <Section id="features" title="Features" intro="The report covers your realised gains. Four more parts come with it: the year wrap, Hindsight, the dead-token finder, and the onchain stamp.">
              <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
                {FEATURES.map((f) => (
                  <div key={f.name} className="border-t border-rule pt-4">
                    <h3 className="text-[15px] font-semibold">{f.name}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{f.body}</p>
                  </div>
                ))}
              </div>
            </Section>

            <Section id="method" title="How the numbers work" intro="SolTally follows these rules for every report. Check here first if a number looks off.">
              <Card>
                <Rule term="What counts as a sale">
                  <p>SolTally treats every swap as a sale of the token you sent and a purchase of the token you got. Swap 1 SOL for BONK and you have sold 1 SOL and bought BONK.</p>
                  <p>The sale price is the swap&apos;s own USD value at that minute, straight from the DEX trade.</p>
                </Rule>
                <Rule term="Matching costs">
                  <p>SolTally matches costs first in, first out. If you bought a token three times and then sold part of it, the oldest purchase counts first.</p>
                  <p>
                    For tokens you held before the year started, SolTally can&apos;t see the purchase. It uses CoinGecko&apos;s average buy price for your wallet and marks the sale <span className="font-medium text-ink">est. cost</span>. If CoinGecko has no buy price either, the cost counts as zero and the sale says <span className="font-medium text-ink">no cost found</span>.
                  </p>
                </Rule>
                <Rule term="Stablecoins">
                  <p>USDC, USDT and PYUSD count as cash. Selling a token for USDC is a sale; swapping USDC for USDT isn&apos;t.</p>
                </Rule>
                <Rule term="Your currency">
                  <p>SolTally works in US dollars first, then converts each sale at that day&apos;s rate. Your gain in naira can differ from your gain in dollars if the naira moved during the year.</p>
                </Rule>
                <Rule term="Small tokens">
                  <p>
                    A token with no CoinGecko listing gets an <span className="font-medium text-ink">Unlisted, pool-priced</span> tag. The tag tells you the price came from the token&apos;s pool. The number is still the actual value of your swap.
                  </p>
                </Rule>
                <Rule term="SOL view">
                  <p>In SOL view, SOL is the money. Buying a token with SOL is a purchase and carries no gain. Selling that token back for SOL is the sale. Each swap uses the SOL price at that minute.</p>
                </Rule>
                <Rule term="Year wrap">
                  <p>Money in is everything the wallet received from other wallets that year. Money out is everything it sent to them. SolTally values each transfer on the day it moved and leaves swaps out of both.</p>
                  <p>The PnL estimate is money in minus money out. It ignores what you still hold, so it won&apos;t match your realised gain.</p>
                </Rule>
                <Rule term="Hindsight">
                  <p>SolTally takes the amount you sold of each token and prices it at today&apos;s CoinGecko price and today&apos;s exchange rate. A token with no market today counts as worth nothing.</p>
                  <p>Rows under $0.50 and price moves under 2% stay hidden, so a stablecoin drifting by a cent never shows up as a regret.</p>
                </Rule>
                <Rule term="Dead tokens">
                  <p>A token counts as dead when it has no market or has fallen more than 90% from what you paid. If SolTally can&apos;t price a token and finds no record of you buying it, it marks the token <span className="font-medium text-ink">Check first</span> and leaves it unticked.</p>
                </Rule>
                <Rule term="The serial number">
                  <p>Each report gets a red serial number, like a banknote. The serial is the start of the report&apos;s SHA-256 fingerprint, the same code the stamp writes on chain. Change one trade and you get a different serial.</p>
                </Rule>
              </Card>
            </Section>

            <Section id="data" title="Where the data comes from" intro="CoinGecko supplies the market and onchain data. Solana supplies the transfers, token accounts and the two transactions you can sign.">
              <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
                <Card>
                  <h3 className="text-[15px] font-semibold">CoinGecko API</h3>
                  <ul className="mt-4 divide-y divide-rule">
                    {ENDPOINTS.map(([path, what]) => (
                      <li key={path} className="py-3 first:pt-0 last:pb-0">
                        <p className="break-all font-mono text-[12.5px] text-note">GET {path}</p>
                        <p className="mt-1 text-sm leading-relaxed text-ink-2">{what}</p>
                      </li>
                    ))}
                  </ul>
                </Card>
                <Card>
                  <h3 className="text-[15px] font-semibold">Solana</h3>
                  <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-2">
                    <li>Every number traces back to a swap on a Solana DEX such as Pump.fun, PumpSwap, Raydium, Meteora or Orca. Each sale links to its transaction on Solscan.</li>
                    <li>The year wrap reads your transfers with <code className={code}>getSignaturesForAddress</code> and <code className={code}>getTransaction</code>.</li>
                    <li>The dead-token finder reads your token accounts with <code className={code}>getTokenAccountsByOwner</code> and builds <code className={code}>Burn</code> and <code className={code}>CloseAccount</code> instructions.</li>
                    <li>The stamp calls the SPL Memo program on mainnet.</li>
                  </ul>
                </Card>
              </div>
            </Section>

            <Section id="safety" title="Safety and privacy">
              <Card>
                <ul className="grid gap-x-8 gap-y-4 text-sm leading-relaxed text-ink-2 md:grid-cols-2">
                  <li>SolTally reads public Solana data. You never type a seed phrase or private key.</li>
                  <li>Only two actions write to Solana: the stamp and burn-and-close. Your wallet asks you to approve each one, and SolTally sends nothing without your signature.</li>
                  <li>SolTally has no accounts and no database. Your browser builds the report, and closing the tab clears it.</li>
                  <li>Your browser talks only to SolTally&apos;s own <code className={code}>/api</code> routes. The CoinGecko key stays on the server.</li>
                </ul>
              </Card>
            </Section>

            <Section id="limits" title="Limits" intro="Know these before you hand a report to an accountant.">
              <ul className="max-w-[66ch] space-y-3 text-sm leading-relaxed text-ink-2">
                <li>SolTally doesn&apos;t count network or priority fees yet.</li>
                <li>Tokens that arrived by transfer (from an exchange or an airdrop) have no purchase in your swap history. Without a CoinGecko buy price, their cost counts as zero and the sale says so.</li>
                <li>SolTally reads up to 3,000 trades per 30-day window. The report tells you when a wallet hits that cap.</li>
                <li>Money in and out only count tokens with a price. Spam airdrops with no price drop out, and the wrap tells you how many.</li>
                <li>Transfers into token accounts you&apos;ve since closed can&apos;t be found.</li>
                <li>Hindsight uses today&apos;s price, so it changes every time you open it.</li>
              </ul>
            </Section>

            <Section id="faq" title="Questions">
              <div className="divide-y divide-rule border-y border-rule">
                {FAQ.map(([q, a]) => (
                  <details key={q} className="group py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium">
                      {q}
                      <span aria-hidden="true" className="text-ink-3 transition-transform duration-300 group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2 max-w-[64ch] text-sm leading-relaxed text-ink-2">{a}</p>
                  </details>
                ))}
              </div>
            </Section>

            <Section id="developers" title="For developers" intro="SolTally is open source. The README on GitHub has the full docs; this is enough to run it yourself.">
              <div className="grid gap-5 xl:grid-cols-2">
                <Card>
                  <h3 className="text-[15px] font-semibold">Run it locally</h3>
                  <p className="mt-1.5 text-sm text-ink-2">You need Node.js 20 or newer and a CoinGecko API key with Analyst access.</p>
                  <pre className="mt-4 overflow-x-auto rounded-xl bg-note-2 p-4 font-mono text-[12.5px] leading-relaxed text-on-note">
{`git clone https://github.com/collex89/soltally.git
cd soltally
npm install
cp .env.example .env.local
npm run dev`}
                  </pre>
                  <p className="mt-3 text-sm text-ink-2">Put your key in <code className={code}>.env.local</code>, open localhost:3000 and press Try a sample wallet.</p>
                </Card>
                <Card>
                  <h3 className="text-[15px] font-semibold">Environment variables</h3>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div>
                      <dt><code className={code}>COINGECKO_API_KEY</code> <span className="text-xs text-loss-ink">required</span></dt>
                      <dd className="mt-1 text-ink-2">Your CoinGecko Pro key. Only the server sees it.</dd>
                    </div>
                    <div>
                      <dt><code className={code}>SOLANA_RPC</code> <span className="text-xs text-ink-3">recommended</span></dt>
                      <dd className="mt-1 text-ink-2">A server-side RPC with full history for the year wrap and dead tokens. A free Helius key reads a busy wallet in seconds.</dd>
                    </div>
                    <div>
                      <dt><code className={code}>NEXT_PUBLIC_SOLANA_RPC</code> <span className="text-xs text-ink-3">optional</span></dt>
                      <dd className="mt-1 text-ink-2">The RPC your browser uses for wallet connect and signing. The browser can read it, so don&apos;t put a keyed URL here.</dd>
                    </div>
                  </dl>
                </Card>
                <Card className="xl:col-span-2">
                  <h3 className="text-[15px] font-semibold">API routes</h3>
                  <dl className="mt-4 grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
                    {[
                      ["/api/trades", "wallet swaps, one 30-day window per call"],
                      ["/api/pnl", "average buy prices and all-time PnL"],
                      ["/api/tokens", "token names, logos, listed or not"],
                      ["/api/rates", "daily USD to local currency rates"],
                      ["/api/transfers", "money in and out, from Solana RPC"],
                      ["/api/holdings", "tokens still held, with price and cost"],
                      ["/api/prices", "today's price for each token sold"],
                    ].map(([r, d]) => (
                      <div key={r} className="flex gap-3">
                        <dt className="w-32 shrink-0 font-mono text-[12.5px] text-note">{r}</dt>
                        <dd className="text-ink-2">{d}</dd>
                      </div>
                    ))}
                  </dl>
                  <a href="https://github.com/collex89/soltally#readme" target="_blank" rel="noreferrer" className="mt-5 inline-flex text-sm text-note underline">
                    Read the full README on GitHub
                  </a>
                </Card>
              </div>
            </Section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
