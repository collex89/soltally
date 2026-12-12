"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import WalletButton from "./WalletButton";
import Rosette from "./Rosette";

export function SiteHeader() {
  const path = usePathname();
  const onGuide = path === "/how-it-works";
  return (
    <header className="bg-note text-on-note">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-on-note/10 ring-1 ring-on-note/20">
            <Rosette months={[1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1, 1]} seed="0f4c45c0262d17806d10211eeef2ec00" size={26} animate={false} title="" />
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.02em]">SolTally</span>
        </Link>
        <nav className="flex items-center gap-3 sm:gap-5">
          <Link
            href={onGuide ? "/" : "/how-it-works"}
            className="whitespace-nowrap text-sm text-on-note-2 transition-colors hover:text-on-note"
          >
            <span className="sm:hidden">{onGuide ? "App" : "Guide"}</span>
            <span className="hidden sm:inline">{onGuide ? "Open the app" : "How it works"}</span>
          </Link>
          <WalletButton />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-ink-3 sm:px-6">
        <p>
          Prices and trades by{" "}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline">
            CoinGecko API
          </a>
          . Not tax advice.
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link href="/how-it-works" className="underline">
            How it works
          </Link>
          <a href="https://github.com/collex89/soltally" target="_blank" rel="noreferrer" className="underline">
            GitHub
          </a>
          <span>
            Built by Collins Ugwu ·{" "}
            <a href="https://x.com/collex89" target="_blank" rel="noreferrer" className="underline">
              @collex89
            </a>
          </span>
        </p>
      </div>
    </footer>
  );
}
