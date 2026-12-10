"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { ArrowRight, CaretDown } from "@phosphor-icons/react";
import { CURRENCIES, CURRENCY_CODES } from "@/lib/currencies";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const THIS_YEAR = new Date().getUTCFullYear();
export const YEARS = [THIS_YEAR, THIS_YEAR - 1, THIS_YEAR - 2].filter((y) => y >= 2024);

function Select({ label, value, onChange, children, id }) {
  return (
    <label htmlFor={id} className="relative block">
      <span className="mb-1.5 block text-xs font-medium text-ink-2">{label}</span>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none rounded-2xl bg-paper-2 py-3 pl-4 pr-10 text-[15px] ring-1 ring-rule transition-shadow duration-300 hover:ring-ink-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-note"
      >
        {children}
      </select>
      <CaretDown size={16} weight="light" className="pointer-events-none absolute bottom-3.5 right-4 text-ink-3" />
    </label>
  );
}

export default function ReportForm({ onSubmit, onSample, busy, initial }) {
  const { publicKey } = useWallet();
  const [address, setAddress] = useState(initial?.address || "");
  const [year, setYear] = useState(initial?.year || THIS_YEAR);
  // USD by default; the visitor can pick their own currency.
  const [currency, setCurrency] = useState(initial?.currency || "usd");
  const [touched, setTouched] = useState(false);

  // When a wallet connects, fill its address in (adjusting state during render,
  // not in an effect, so React doesn't render twice).
  const connectedKey = publicKey?.toBase58() || "";
  const [lastKey, setLastKey] = useState(connectedKey);
  if (connectedKey && connectedKey !== lastKey) {
    setLastKey(connectedKey);
    setAddress(connectedKey);
  }

  const valid = BASE58.test(address.trim());

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (valid && !busy) onSubmit({ address: address.trim(), year: Number(year), currency });
      }}
      className="rounded-[2rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06]"
    >
      <div className="rounded-[calc(2rem-0.375rem)] bg-paper-2 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] sm:p-6">
        <label htmlFor="wallet" className="mb-1.5 block text-xs font-medium text-ink-2">
          Solana wallet address
        </label>
        <input
          id="wallet"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="Paste a wallet, or connect one above"
          spellCheck={false}
          autoComplete="off"
          aria-invalid={touched && !valid}
          aria-describedby="wallet-help"
          className="w-full rounded-2xl bg-paper px-4 py-3.5 font-mono text-[15px] tnum ring-1 ring-rule placeholder:font-sans placeholder:text-ink-3 transition-shadow duration-300 hover:ring-ink-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-note"
        />
        <p id="wallet-help" className={`mt-1.5 min-h-5 text-xs ${touched && address && !valid ? "text-loss-ink" : "text-ink-3"}`}>
          {touched && address && !valid
            ? "That isn't a Solana address. It should be 32 to 44 letters and numbers."
            : "Read-only. SolTally never asks for your seed phrase or moves funds."}
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <Select id="year" label="Tax year" value={year} onChange={setYear}>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
                {y === THIS_YEAR ? " (so far)" : ""}
              </option>
            ))}
          </Select>
          <Select id="currency" label="Report currency" value={currency} onChange={setCurrency}>
            <optgroup label="Your money">
              {CURRENCY_CODES.filter((c) => !CURRENCIES[c].crypto).map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()} · {CURRENCIES[c].label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Crypto">
              <option value="sol">SOL · measure gains in SOL</option>
            </optgroup>
          </Select>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button
            type="submit"
            disabled={busy}
            className="group inline-flex items-center gap-3 rounded-full bg-note py-2 pl-6 pr-2 text-[15px] font-medium text-on-note shadow-[0_10px_24px_-10px_rgba(11,58,53,0.6)] transition-[transform,background-color] duration-300 ease-[var(--ease-spring)] hover:bg-note-3 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
          >
            {busy ? "Building your report…" : "Build my report"}
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-on-note/15 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:translate-x-0.5 group-hover:scale-105">
              <ArrowRight size={18} weight="light" />
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSample({ year: Number(year), currency })}
            className="text-sm text-note underline decoration-note/40 hover:decoration-note disabled:opacity-50"
          >
            Try a sample wallet
          </button>
        </div>
      </div>
    </form>
  );
}
