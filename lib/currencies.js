// Currencies CoinGecko supports on all endpoints, including historical charts.
export const CURRENCIES = {
  usd: { label: "US dollar", symbol: "$" },
  ngn: { label: "Nigerian naira", symbol: "₦" },
  eur: { label: "Euro", symbol: "€" },
  gbp: { label: "British pound", symbol: "£" },
  cad: { label: "Canadian dollar", symbol: "CA$" },
  aud: { label: "Australian dollar", symbol: "A$" },
  inr: { label: "Indian rupee", symbol: "₹" },
  zar: { label: "South African rand", symbol: "R" },
  brl: { label: "Brazilian real", symbol: "R$" },
  try: { label: "Turkish lira", symbol: "₺" },
  ars: { label: "Argentine peso", symbol: "AR$" },
  php: { label: "Philippine peso", symbol: "₱" },
  idr: { label: "Indonesian rupiah", symbol: "Rp" },
  mxn: { label: "Mexican peso", symbol: "MX$" },
  jpy: { label: "Japanese yen", symbol: "¥" },
  sgd: { label: "Singapore dollar", symbol: "S$" },
  chf: { label: "Swiss franc", symbol: "CHF" },
  aed: { label: "UAE dirham", symbol: "AED" },
  sol: { label: "Solana, measured in SOL", symbol: "SOL", crypto: true },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES);

// Best guess at the visitor's own currency from their time zone; USD otherwise.
const ZONE_CURRENCY = [
  [/^Africa\/Lagos$/, "ngn"],
  [/^Africa\/Johannesburg$/, "zar"],
  [/^Europe\/London$/, "gbp"],
  [/^Europe\/(Zurich)$/, "chf"],
  [/^Europe\/(Istanbul)$/, "try"],
  [/^Europe\//, "eur"],
  [/^Asia\/(Kolkata|Calcutta)$/, "inr"],
  [/^Asia\/Tokyo$/, "jpy"],
  [/^Asia\/Singapore$/, "sgd"],
  [/^Asia\/Manila$/, "php"],
  [/^Asia\/(Jakarta|Makassar|Jayapura)$/, "idr"],
  [/^Asia\/Dubai$/, "aed"],
  [/^America\/(Sao_Paulo|Fortaleza|Recife|Bahia|Manaus|Belem)$/, "brl"],
  [/^America\/(Argentina|Buenos_Aires)/, "ars"],
  [/^America\/(Mexico_City|Monterrey|Cancun|Tijuana|Merida)$/, "mxn"],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns)$/, "cad"],
  [/^Australia\//, "aud"],
];

export function guessCurrency() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    for (const [re, code] of ZONE_CURRENCY) if (re.test(tz)) return code;
  } catch {}
  return "usd";
}
