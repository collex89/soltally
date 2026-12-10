import { CURRENCIES } from "./currencies";
import { BASIS_LABEL } from "./gains";

export function money(value, currency, { signed = false, compact = false } = {}) {
  const code = currency.toUpperCase();
  if (currency === "sol") {
    const a = Math.abs(value);
    const digits = a === 0 ? 2 : a < 0.01 ? 6 : a < 1 ? 4 : a < 1000 ? 3 : 1;
    const n = new Intl.NumberFormat("en", { minimumFractionDigits: Math.min(2, digits), maximumFractionDigits: digits }).format(a);
    const sign = value < 0 ? "−" : signed && value > 0 ? "+" : "";
    return `${sign}${n} SOL`;
  }
  const abs = Math.abs(value);
  const digits = abs !== 0 && abs < 1 ? 4 : 2;
  let s;
  try {
    s = new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
      notation: compact && abs >= 100_000 ? "compact" : "standard",
      minimumFractionDigits: compact && abs >= 100_000 ? 0 : 2,
      maximumFractionDigits: compact && abs >= 100_000 ? 1 : digits,
    }).format(abs);
  } catch {
    s = `${CURRENCIES[currency]?.symbol ?? code} ${abs.toFixed(2)}`;
  }
  if (value < 0) return `−${s}`;
  if (signed && value > 0) return `+${s}`;
  return s;
}

export function amount(n) {
  const abs = Math.abs(n);
  return new Intl.NumberFormat("en", {
    maximumFractionDigits: abs >= 1000 ? 0 : abs >= 1 ? 4 : 8,
  }).format(n);
}

export function dateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCsv(report, { address, currency, tokens, serial }) {
  const C = currency.toUpperCase();
  const head = [
    "date_utc",
    "tx_hash",
    "token_sold",
    "token_address",
    "amount_sold",
    `proceeds_${C}`,
    `cost_basis_${C}`,
    `gain_${C}`,
    "proceeds_USD",
    "cost_basis_USD",
    `usd_to_${C}_rate`,
    "cost_basis_method",
    "received_token_address",
    "dex",
  ];
  const dp = currency === "sol" ? 6 : 2;
  const rows = report.disposals.map((d) => [
    d.ts,
    d.tx,
    tokens[d.mint]?.symbol || "",
    d.mint,
    d.amount,
    d.proceedsLocal.toFixed(dp),
    d.costLocal.toFixed(dp),
    d.gainLocal.toFixed(dp),
    d.proceedsUsd.toFixed(2),
    d.costUsd.toFixed(2),
    d.rate.toFixed(6),
    BASIS_LABEL[d.basis],
    d.gotMint,
    d.dex || "",
  ]);
  const meta = [
    [`# SolTally report ${serial}`],
    [`# wallet ${address}`],
    [`# year ${report.year}, currency ${C}, method FIFO, prices from CoinGecko onchain data${currency === "sol" ? "; SOL is the unit, so SOL swaps carry no gain" : ""}`],
    [`# net ${report.totals.net.toFixed(dp)} ${C} (gains ${report.totals.gains.toFixed(dp)}, losses ${report.totals.losses.toFixed(dp)})`],
    ["# not tax advice"],
  ];
  return [...meta, head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Canonical fingerprint of a report: same wallet + year + currency + trades -> same hash.
export function reportFingerprint(report, { address, currency }) {
  return JSON.stringify({
    v: 1,
    address,
    year: report.year,
    currency,
    net: Math.round(report.totals.net * 100) / 100,
    sales: report.disposals.map((d) => d.tx),
  });
}

export function serialFromHash(hex) {
  const s = hex.slice(0, 10).toUpperCase();
  return `ST ${s.slice(0, 2)} ${s.slice(2, 6)} ${s.slice(6, 10)}`;
}
