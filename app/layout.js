import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import Providers from "@/components/Providers";
import "./globals.css";


export const metadata = {
  metadataBase: new URL("https://soltally.vercel.app"),
  title: "SolTally: your Solana gains, priced to the minute",
  description:
    "Paste a Solana wallet, pick a year and your currency, and get realised gains and losses for every swap, including small tokens other tax apps price at zero. Prices by CoinGecko.",
};

export const viewport = {
  themeColor: "#0f4c45",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full`}>
      <body className="relative min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
