"use client";

import { useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { Buffer } from "buffer";
import { DownloadSimple, ImageSquare, Stamp, ArrowUpRight, CheckCircle } from "@phosphor-icons/react";
import { toPng } from "html-to-image";
import { buildCsv } from "@/lib/format";
import ShareCard from "./ShareCard";
import WalletButton from "./WalletButton";

const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Pill({ children, onClick, disabled, title }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="inline-flex items-center gap-2 rounded-full bg-paper-2 px-4 py-2.5 text-sm ring-1 ring-rule transition-[transform,box-shadow] duration-300 ease-[var(--ease-spring)] hover:ring-ink-3 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
    >
      {children}
    </button>
  );
}

export default function Actions({ report, currency, address, serial, hash, tokens }) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();
  const cardRef = useRef(null);
  const [stamp, setStamp] = useState({ state: "idle", sig: "", error: "" });
  const [imgBusy, setImgBusy] = useState(false);

  const file = `soltally-${report.year}-${currency}-${address.slice(0, 6)}`;

  async function saveImage() {
    if (!cardRef.current) return;
    setImgBusy(true);
    try {
      const url = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const blob = await (await fetch(url)).blob();
      download(`${file}.png`, blob);
    } finally {
      setImgBusy(false);
    }
  }

  async function stampOnSolana() {
    if (!publicKey) return;
    setStamp({ state: "signing", sig: "", error: "" });
    try {
      const memo = `SolTally v1 | ${serial} | wallet ${address} | ${report.year} ${currency.toUpperCase()} | sha256:${hash}`;
      const ix = new TransactionInstruction({
        programId: MEMO_PROGRAM,
        keys: [{ pubkey: publicKey, isSigner: true, isWritable: false }],
        data: Buffer.from(memo, "utf8"),
      });
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      const tx = new Transaction({ feePayer: publicKey, blockhash, lastValidBlockHeight }).add(ix);
      const sig = await sendTransaction(tx, connection);
      setStamp({ state: "sent", sig, error: "" });
      connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed").then(
        () => setStamp((s) => ({ ...s, state: "confirmed" })),
        () => {}
      );
    } catch (e) {
      const msg = String(e?.message || e);
      setStamp({
        state: "error",
        sig: "",
        error: /reject/i.test(msg)
          ? "You cancelled the signature. Nothing was sent."
          : /insufficient|0x1|debit/i.test(msg)
          ? "Your wallet needs a little SOL (about 0.000005) to pay the network fee."
          : "The stamp didn't go through. Check your wallet and try again.",
      });
    }
  }

  return (
    <section aria-labelledby="actions-title" className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
      <div className="rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06]">
        <div className="rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">
          <h3 id="actions-title" className="text-[15px] font-semibold">
            Take it with you
          </h3>
          <p className="mt-1 max-w-prose text-sm text-ink-2">
            The CSV has every sale with its date, Solscan hash, amounts, cost basis method and the exchange rate used, ready for an accountant or a tax app.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill onClick={() => download(`${file}.csv`, new Blob([buildCsv(report, { address, currency, tokens, serial })], { type: "text/csv" }))}>
              <DownloadSimple size={18} weight="light" /> Download CSV
            </Pill>
            <Pill onClick={saveImage} disabled={imgBusy}>
              <ImageSquare size={18} weight="light" /> {imgBusy ? "Saving…" : "Save share card"}
            </Pill>
          </div>

          <div className="mt-6 border-t border-rule pt-5">
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <Stamp size={18} weight="light" className="text-serial" /> Stamp this report on Solana
            </h4>
            <p className="mt-1 max-w-prose text-sm text-ink-2">
              Writes the report&apos;s serial and fingerprint into a memo on Solana mainnet, signed by your wallet. Anyone can later check that this exact report existed on this date. Network fee is about 0.000005 SOL.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {connected ? (
                <Pill onClick={stampOnSolana} disabled={stamp.state === "signing" || stamp.state === "sent" || stamp.state === "confirmed"}>
                  <Stamp size={18} weight="light" />
                  {stamp.state === "signing" ? "Waiting for your wallet…" : stamp.state === "sent" ? "Confirming…" : stamp.state === "confirmed" ? "Stamped" : "Sign and stamp"}
                </Pill>
              ) : (
                <WalletButton tone="paper" />
              )}
              {stamp.sig && (
                <a href={`https://solscan.io/tx/${stamp.sig}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-note underline">
                  {stamp.state === "confirmed" && <CheckCircle size={16} weight="light" />} View on Solscan <ArrowUpRight size={14} weight="light" />
                </a>
              )}
            </div>
            {stamp.error && <p className="mt-2 text-sm text-loss-ink">{stamp.error}</p>}
          </div>
        </div>
      </div>

      <div className="mx-auto">
        <ShareCard ref={cardRef} report={report} currency={currency} address={address} serial={serial} hash={hash} />
      </div>
    </section>
  );
}
