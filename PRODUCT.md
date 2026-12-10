# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + Tailwind CSS, deployed on Vercel. The CoinGecko API key lives only in server-side API routes.

## Users

Everyday Solana traders worldwide who swap small and new tokens (memecoins, pump.fun launches, long-tail DEX tokens) and need to know what they gained or lost in a tax year. Many are not crypto-tax experts. Nigeria (naira) is a first-class currency, but the product is global.

## Product Purpose

Paste or connect a Solana wallet, pick a year and a currency, and get realised gains and losses for every swap, priced at the minute it happened, converted at that day's exchange rate. Export a CSV for an accountant or tax app. Success: a trader leaves with a number they can file and a ledger they can defend.

## Positioning

Mainstream crypto tax apps show long-tail Solana tokens at $0 when the token has no listed price. SolTally prices every swap from the DEX pool at the trade's timestamp (CoinGecko onchain data covers tokens that have since died), so the small tokens other tools miss are priced.

## Operating Context

- Year-end: many countries close the tax year on 31 December. Nigeria's Nigeria Tax Act 2025 (in force since 1 Jan 2026) taxes net digital-asset gains.
- EU DAC8 / OECD CARF reporting starts with 2026 data, so traders will be matched against exchange reports.
- Built for the Long Tail hackathon (CoinGecko API x Superteam), Consumer Apps track, due 15 Dec 2026 23:59 UTC.

## Capabilities and Constraints

- Data: CoinGecko Pro API (Analyst access until 31 Dec 2026): wallet trades by network (30-day windows), wallet PnL, onchain token info, historical fiat rates.
- Every swap is treated as a disposal of the token sent and an acquisition of the token received. Cost basis method: FIFO.
- Cost basis for tokens bought before the selected year falls back to CoinGecko's wallet average buy price, clearly labelled.
- Solana: wallet connect (Phantom/Solflare) to fill the address; optional mainnet memo transaction that stamps a hash of the report on Solana.
- Not tax advice. Does not compute tax owed. Transaction fees are not included yet.

## Brand Commitments

Name: SolTally. Built by Collins Ugwu (@collex89). Credit CoinGecko data wherever it's shown.

## Evidence on Hand

No users, testimonials or benchmarks yet. Do not invent any.

## Product Principles

1. Every number traces back to a swap the user can open on Solscan.
2. Say plainly what is estimated or missing; never hide a gap behind a zero.
3. Someone new to crypto finishes without help.
4. The user's own currency first.
