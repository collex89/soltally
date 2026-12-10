"use client";

import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";

// Wallets that follow the Wallet Standard (Phantom, Solflare, Backpack, ...) are
// detected automatically, so no wallet list is passed in.
const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.mainnet-beta.solana.com";

export default function Providers({ children }) {
  return (
    <ConnectionProvider endpoint={RPC}>
      <WalletProvider wallets={[]} autoConnect={false}>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}
