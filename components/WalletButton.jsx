"use client";

import { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { Wallet, SignOut, ArrowUpRight, Copy, Check, CaretDown } from "@phosphor-icons/react";
import { short } from "@/lib/gains";

export default function WalletButton({ tone = "note" }) {
  const { wallets, select, connect, disconnect, wallet, publicKey, connected, connecting } = useWallet();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const ref = useRef(null);

  const installed = wallets.filter(
    (w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable
  );

  useEffect(() => {
    if (!pending || !wallet || connected) return;
    connect()
      .catch((e) => setError(e?.message?.includes("User rejected") ? "Connection cancelled." : "Couldn't connect that wallet."))
      .finally(() => setPending(false));
  }, [pending, wallet, connected, connect]);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const base =
    tone === "note"
      ? "bg-on-note/10 text-on-note ring-1 ring-on-note/25 hover:bg-on-note/15"
      : "bg-note text-on-note hover:bg-note-3";

  if (connected && publicKey) {
    const addr = publicKey.toBase58();
    const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-paper-3 focus-visible:bg-paper-3 focus-visible:outline-none";
    return (
      <div ref={ref} className="relative">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="menu"
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors duration-300 ease-[var(--ease-spring)] active:scale-[0.98] ${base}`}
        >
          {wallet?.adapter.icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={wallet.adapter.icon} alt="" width={18} height={18} className="rounded" />
          ) : (
            <Wallet size={18} weight="light" />
          )}
          <span className="font-mono tnum">{short(addr)}</span>
          <CaretDown size={14} weight="light" className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </button>
        {open && (
          <div
            role="menu"
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            className="rise absolute right-0 z-30 mt-2 w-72 rounded-[1.25rem] bg-paper-2 p-1.5 text-ink shadow-[0_18px_40px_-12px_rgba(11,58,53,0.35)] ring-1 ring-rule"
          >
            <div className="rounded-[calc(1.25rem-0.375rem)] bg-paper-2 p-2">
              <div className="px-3 pb-2 pt-1">
                <p className="text-xs text-ink-3">Connected{wallet ? ` with ${wallet.adapter.name}` : ""}</p>
                <p className="mt-1 break-all font-mono text-xs text-ink-2">{addr}</p>
              </div>
              <button
                role="menuitem"
                autoFocus
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(addr);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    setCopied(false);
                  }
                }}
                className={item}
              >
                {copied ? <Check size={18} weight="light" className="text-gain-ink" /> : <Copy size={18} weight="light" />}
                {copied ? "Copied" : "Copy address"}
              </button>
              <a role="menuitem" href={`https://solscan.io/account/${addr}`} target="_blank" rel="noreferrer" onClick={() => setOpen(false)} className={item}>
                <ArrowUpRight size={18} weight="light" /> View on Solscan
              </a>
              <div className="my-1 border-t border-rule" />
              <button
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  disconnect();
                }}
                className={`${item} text-loss-ink`}
              >
                <SignOut size={18} weight="light" /> Disconnect
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors duration-300 ease-[var(--ease-spring)] active:scale-[0.98] ${base}`}
      >
        <Wallet size={18} weight="light" />
        {connecting || pending ? "Connecting…" : "Connect wallet"}
      </button>
      {open && (
        <div className="rise absolute right-0 z-30 mt-2 w-72 rounded-[1.25rem] bg-paper-2 p-1.5 text-ink shadow-[0_18px_40px_-12px_rgba(11,58,53,0.35)] ring-1 ring-rule">
          <div className="rounded-[calc(1.25rem-0.375rem)] bg-paper-2 p-2">
            {installed.length ? (
              installed.map((w) => (
                <button
                  key={w.adapter.name}
                  onClick={() => {
                    setError("");
                    select(w.adapter.name);
                    setPending(true);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-paper-3"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={w.adapter.icon} alt="" width={22} height={22} className="rounded-md" />
                  {w.adapter.name}
                </button>
              ))
            ) : (
              <div className="px-3 py-2.5 text-sm text-ink-2">
                No Solana wallet found in this browser. You can still paste any wallet address.
                <a
                  href="https://phantom.com/download"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 flex items-center gap-1 text-note underline"
                >
                  Get Phantom <ArrowUpRight size={14} weight="light" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}
      {error && <p className="absolute right-0 mt-2 text-xs text-on-note-2">{error}</p>}
    </div>
  );
}
