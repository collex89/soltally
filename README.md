# SolTally

**Your Solana gains, priced to the minute, in your own currency.**

Paste a Solana wallet, pick a tax year and a currency, and SolTally works out the realised gain or loss on every swap you made that year. It prices each swap at the minute it happened, so the small tokens most crypto tax apps show as $0 get a real price too. Then it converts everything to naira, dollars, euros, pounds or 14 other currencies at that day's exchange rate. One switch flips the whole report to SOL, so you can see whether your trades beat just holding SOL.

Built for **Long Tail: a CoinGecko API hackathon on Solana** (CoinGecko API x Superteam), Consumer Apps track.

Live app: _add your Vercel link here_ · Demo video: _add your link here_

![Landing page](docs/screenshot-landing.png)
![Report](docs/screenshot-report.png)

## The problem

Tax years close on 31 December in a lot of countries, and 2026 is the first year many traders get reported on. The EU's DAC8 rules apply from 1 January 2026, more than 70 countries have signed up to the OECD's matching CARF reporting, and Nigeria's Nigeria Tax Act 2025 taxes net gains on digital assets from 2026.

If you trade on Solana, a big share of your swaps are in tokens that only live in a DEX pool: pump.fun launches, memecoins, tokens that died a week later. Mainstream tax apps look those tokens up by name, find no listed price, and record them at zero. Your gains and losses come out wrong, and you find out at filing time.

## What SolTally does

1. You paste a wallet or connect one (Phantom, Solflare, Backpack, or any Wallet Standard wallet).
2. SolTally reads every swap that wallet made in the year from CoinGecko's onchain wallet data, 30 days at a time.
3. Each swap counts as a sale of the token you sent and a purchase of the token you got. The sale price is the swap's own USD value at that minute.
4. Costs are matched first-in, first-out. Tokens you held from before the year use CoinGecko's average buy price for your wallet and are marked "est. cost". Nothing is hidden behind a zero.
5. Everything is converted at that day's rate and you get:
   - the net result for the year, gains, losses, and number of sales
   - a switch between your local currency and SOL (in SOL view, SOL is the money: swaps in and out of SOL carry no gain, and each swap uses the SOL price at that minute)
   - a month-by-month chart
   - a table by token, with small "unlisted" tokens flagged as priced from their pool
   - every sale in a list, each linked to its transaction on Solscan
   - a CSV for an accountant or a tax app
   - a share card
   - an optional **stamp on Solana**: a memo transaction, signed by your wallet, that writes the report's serial number and SHA-256 fingerprint on mainnet

Every report gets a red serial number, like a banknote. That serial is the start of the report's fingerprint, and it's the same code that goes on chain when you stamp it.

## How CoinGecko API is used

All market and onchain data comes from the CoinGecko API (Analyst plan). The key stays on the server: the browser only ever talks to SolTally's own `/api` routes.

| Endpoint | What SolTally uses it for |
| --- | --- |
| `GET /onchain/networks/solana/wallets/{address}/trades` | Every swap in the year, in 30-day windows with cursor paging. Gives the time, tokens, amounts, USD value and per-token USD price at the minute of the trade. This is the core of the report. |
| `GET /onchain/wallets/{address}/pnl` | Average buy price per token, used as the cost basis for tokens held before the year, plus CoinGecko's all-time realised PnL as a cross-check shown in the report. |
| `GET /onchain/networks/solana/tokens/multi/{addresses}` | Token names, symbols and logos, and whether the token is listed as a coin on CoinGecko. Tokens with no listing get the "Unlisted, pool-priced" tag. |
| `GET /coins/bitcoin/market_chart/range` (in USD and in the chosen currency, including `sol`) | Daily USD-to-local (or USD-to-SOL) rates for the whole year. |

The API routes are in `app/api/` and the client wrapper (with caching and retries) is `lib/server/coingecko.js`. CoinGecko is credited wherever its data is shown.

## How Solana is used

- **Onchain data:** every number in the report comes from swaps on Solana DEXs (Pump.fun, PumpSwap, Raydium, Meteora, Orca and others), and each sale links to its Solana transaction on Solscan.
- **Wallets:** connect any Wallet Standard wallet with `@solana/wallet-adapter-react` to fill in your address.
- **Program call:** "Stamp on Solana" builds a transaction for the SPL Memo program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) with the report serial and fingerprint, signed and sent by your wallet on mainnet. It costs about 0.000005 SOL.

## Run it locally

You need Node.js 20 or newer and a CoinGecko API key with Analyst access or above (hackathon builders can claim one on the [Long Tail page](https://superteam.fun/earn/hackathon/long-tail)).

```bash
git clone https://github.com/<your-username>/soltally.git
cd soltally
npm install
cp .env.example .env.local    # then put your key in .env.local
npm run dev
```

Open http://localhost:3000 and press **Try a sample wallet** to see a full report without pasting anything.

### Environment variables

| Name | Required | What it is |
| --- | --- | --- |
| `COINGECKO_API_KEY` | yes | Your CoinGecko Pro API key. Server-side only. |
| `NEXT_PUBLIC_SOLANA_RPC` | no | Solana mainnet RPC for wallet connect and the stamp. Defaults to the public endpoint. |

### Deploy on Vercel

Import the repo in Vercel, add `COINGECKO_API_KEY` under Environment Variables, and deploy. No other setup is needed.

## Project layout

```
app/
  page.js              the whole app (form, progress, report)
  api/trades/route.js  wallet swaps, one 30-day window per call
  api/pnl/route.js     average buy prices + all-time PnL
  api/tokens/route.js  token names, logos, listed or not
  api/rates/route.js   daily USD -> local currency rates
lib/
  gains.js             FIFO gains engine (runs in the browser)
  format.js            money formatting, CSV, report fingerprint
  server/coingecko.js  CoinGecko client (server only)
components/            summary plate, chart, tables, wallet, stamp, share card
```

## Limits, stated plainly

- Not tax advice. SolTally records your trades. It does not work out tax owed, and rules differ by country.
- Network and priority fees aren't included yet.
- Tokens that came into the wallet by transfer (from an exchange, an airdrop) have no purchase in the wallet's swap history. If CoinGecko has no average buy price for them either, their cost counts as zero and the sale is flagged "no cost found".
- Very busy wallets are capped at 3,000 trades per 30-day window. The report says so when that happens.
- USDC, USDT and PYUSD are treated as cash.

## What was built during the hackathon

Everything in this repo was written from 10 December 2026, inside the hackathon window.

## Credits

Market and onchain data by [CoinGecko API](https://www.coingecko.com/en/api). Built by Collins Ugwu ([@collex89](https://x.com/collex89)).
