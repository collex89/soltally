// Server-only CoinGecko client. Never import this from a client component:
// it reads the API key from the environment.
import "server-only";

const BASE = process.env.COINGECKO_BASE_URL || "https://pro-api.coingecko.com/api/v3";
const KEY = process.env.COINGECKO_API_KEY;

// Small in-memory cache so a judge re-running the same wallet doesn't burn calls.
const cache = new Map();
const MAX_ENTRIES = 500;

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expires) {
    cache.delete(key);
    return undefined;
  }
  return hit.value;
}

function cacheSet(key, value, ttlMs) {
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expires: Date.now() + ttlMs });
}

export class CoinGeckoError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function cg(path, params = {}, { ttlMs = 60_000 } = {}) {
  if (!KEY) throw new CoinGeckoError("COINGECKO_API_KEY is not set on the server.", 500);

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const url = `${BASE}${path}${qs.size ? `?${qs}` : ""}`;

  const cached = cacheGet(url);
  if (cached !== undefined) return cached;

  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      headers: { "x-cg-pro-api-key": KEY, accept: "application/json" },
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      cacheSet(url, json, ttlMs);
      return json;
    }
    // Back off on rate limits and transient errors, fail fast otherwise.
    if (res.status === 429 || res.status >= 500) {
      lastError = new CoinGeckoError(`CoinGecko returned ${res.status}`, res.status);
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      continue;
    }
    const body = await res.text().catch(() => "");
    throw new CoinGeckoError(`CoinGecko returned ${res.status}: ${body.slice(0, 200)}`, res.status);
  }
  throw lastError;
}

// Solana addresses are base58, 32 to 44 characters.
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export function isSolanaAddress(s) {
  return typeof s === "string" && BASE58.test(s);
}

export function jsonError(message, status = 400) {
  return Response.json({ error: message }, { status });
}
