// A real, public Solana wallet picked from CoinGecko's trending pools, used for
// the "Try a sample wallet" button so judges can see a full report in one click.
export const SAMPLE_WALLET = "GkKU3mr4R7CTH3BYQyAus7jHy9HYXXJQaY77QUr6N1Na";

// Synthetic figures for the specimen plate on the landing page. Labelled as a
// specimen in the UI; not anyone's real report.
export const SPECIMEN = {
  currency: "usd",
  year: new Date().getUTCFullYear(),
  months: [120, -40, 310, 90, -210, 60, 0, 440, -95, 180, 260, -30],
  totals: { net: 886.21, gains: 1_407.72, losses: -521.51, sales: 214, tokensSold: 37, estimated: 0 },
};
