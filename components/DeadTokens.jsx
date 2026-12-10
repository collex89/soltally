"use client";

import { useEffect, useMemo, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { Skull, ArrowUpRight, Warning, CheckCircle } from "@phosphor-icons/react";
import { money, amount as fmtAmount } from "@/lib/format";
import { short } from "@/lib/gains";
import WalletButton from "./WalletButton";

const PER_TX = 6; // accounts per transaction (burn + close each), well under the size limit

const STATUS = {
  "no-market": { label: "No market", tip: "CoinGecko has no current price: nobody is trading it." },
  down: { label: "Down 90%+", tip: "Still trades, but worth under a tenth of what you paid and under $1 in all." },
  unsure: { label: "Check first", tip: "No price on CoinGecko and no record of you buying it with a swap. It may be a real asset CoinGecko doesn't price, so it is never selected for you." },
};

// SPL Token instructions (same layout in Token and Token-2022).
function burnIx(programId, account, mint, owner, raw) {
  const data = new Uint8Array(9);
  data[0] = 8; // Burn
  new DataView(data.buffer).setBigUint64(1, BigInt(raw), true);
  return new TransactionInstruction({
    programId,
    keys: [
      { pubkey: account, isSigner: false, isWritable: true },
      { pubkey: mint, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
    ],
    data,
  });
}
function closeIx(programId, account, owner) {
  return new TransactionInstruction({
    programId,
    keys: [
      { pubkey: account, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
    ],
    data: Uint8Array.of(9), // CloseAccount
  });
}

const sol = (lamports) => `${(lamports / 1e9).toLocaleString("en", { maximumFractionDigits: 4 })} SOL`;

export default function DeadTokens({ address, currency, rateNow }) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(new Set());
  const [includeEmpty, setIncludeEmpty] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [run, setRun] = useState({ state: "idle", sigs: [], error: "" });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    fetch(`/api/holdings?address=${address}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Couldn't check this wallet's holdings.");
        return j;
      })
      .then(
        (j) => {
          if (!live) return;
          setData(j);
          setError("");
          setPicked(new Set(j.dead.filter((d) => d.status !== "unsure").map((d) => d.account)));
        },
        (e) => live && setError(e.message)
      );
    return () => {
      live = false;
    };
  }, [address, reload]);

  const local = (usd) => money(usd * rateNow, currency);
  const mine = connected && publicKey?.toBase58() === address;

  const totals = useMemo(() => {
    if (!data) return null;
    const known = data.dead.filter((d) => d.status !== "unsure" && d.costUsd != null);
    const cost = known.reduce((s, d) => s + d.costUsd, 0);
    const value = known.reduce((s, d) => s + d.valueUsd, 0);
    const chosen = data.dead.filter((d) => picked.has(d.account));
    const closeList = [...chosen, ...(includeEmpty ? data.empty : [])];
    return {
      cost,
      value,
      loss: value - cost,
      chosen,
      closeList,
      rent: closeList.reduce((s, d) => s + d.rentLamports, 0),
      emptyRent: data.empty.reduce((s, d) => s + d.rentLamports, 0),
    };
  }, [data, picked, includeEmpty]);

  if (error) {
    return (
      <Shell>
        <p className="mt-2 text-sm text-ink-2">{error}</p>
        <button onClick={() => setReload((n) => n + 1)} className="mt-2 text-sm text-note underline">
          Try again
        </button>
      </Shell>
    );
  }
  if (!data) {
    return (
      <Shell>
        <p className="mt-2 text-sm text-ink-2" aria-live="polite">
          Checking what this wallet still holds…
        </p>
      </Shell>
    );
  }
  if (!data.dead.length && !data.empty.length) {
    return (
      <Shell>
        <p className="mt-2 text-sm text-ink-2">No dead tokens and no empty token accounts in this wallet today. Nothing to clean up.</p>
      </Shell>
    );
  }

  function toggle(acc) {
    setPicked((p) => {
      const n = new Set(p);
      n.has(acc) ? n.delete(acc) : n.add(acc);
      return n;
    });
    setConfirming(false);
  }

  async function burnAndClose() {
    if (!publicKey) return;
    const owner = publicKey;
    const list = totals.closeList;
    const sigs = [];
    setRun({ state: "signing", sigs, error: "" });
    try {
      for (let i = 0; i < list.length; i += PER_TX) {
        const tx = new Transaction();
        for (const d of list.slice(i, i + PER_TX)) {
          const program = new PublicKey(d.program);
          const acc = new PublicKey(d.account);
          if (d.amountRaw && d.amountRaw !== "0") tx.add(burnIx(program, acc, new PublicKey(d.mint), owner, d.amountRaw));
          tx.add(closeIx(program, acc, owner));
        }
        const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
        tx.feePayer = owner;
        tx.recentBlockhash = blockhash;
        const sig = await sendTransaction(tx, connection);
        sigs.push(sig);
        setRun({ state: "signing", sigs: [...sigs], error: "" });
        await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      }
      setRun({ state: "done", sigs, error: "" });
      setConfirming(false);
      setReload((n) => n + 1);
    } catch (e) {
      const msg = String(e?.message || e);
      setRun({
        state: "error",
        sigs,
        error: /reject|cancel/i.test(msg)
          ? sigs.length
            ? "You cancelled. The transactions already signed went through; the rest were not sent."
            : "You cancelled. Nothing was sent."
          : /insufficient|debit/i.test(msg)
          ? "Your wallet needs a little SOL (about 0.00001 per transaction) to pay the network fee."
          : "A transaction didn't go through. Nothing in it changed; check your wallet and try again.",
      });
      setReload((n) => n + 1);
    }
  }

  const n = totals.closeList.length;
  const burning = totals.chosen.length;

  return (
    <Shell>
      <p className="mt-1 max-w-[70ch] text-sm text-ink-2">
        Tokens this wallet still holds today that have no market or have lost over 90%. They aren&apos;t in the report above because you haven&apos;t sold them.
        {totals.cost > 0 && (
          <>
            {" "}They cost <span className="font-medium text-ink tnum">{local(totals.cost)}</span> and are worth{" "}
            <span className="font-medium text-ink tnum">{local(totals.value)}</span> now, an unrealised loss of{" "}
            <span className="font-medium text-loss-ink tnum">{money(totals.loss * rateNow, currency, { signed: true })}</span>.
          </>
        )}
      </p>

      {data.dead.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-xs text-ink-3">
                <th scope="col" className="w-8 py-2 font-medium">
                  <span className="sr-only">Close</span>
                </th>
                <th scope="col" className="py-2 font-medium">Token</th>
                <th scope="col" className="py-2 text-right font-medium">Held</th>
                <th scope="col" className="py-2 text-right font-medium">Cost</th>
                <th scope="col" className="py-2 text-right font-medium">Worth now</th>
                <th scope="col" className="py-2 text-right font-medium">Loss</th>
              </tr>
            </thead>
            <tbody>
              {data.dead.map((d) => (
                <tr key={d.account} className="border-b border-rule/60 last:border-0">
                  <td className="py-2.5">
                    <input
                      type="checkbox"
                      checked={picked.has(d.account)}
                      onChange={() => toggle(d.account)}
                      aria-label={`Burn and close ${d.symbol || short(d.mint)}`}
                      className="h-4 w-4 accent-[var(--color-note)]"
                    />
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      {d.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={d.image} alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-full bg-paper-3 object-cover grayscale" loading="lazy" />
                      ) : (
                        <span className="h-[22px] w-[22px] rounded-full bg-paper-3 ring-1 ring-rule" />
                      )}
                      <a href={`https://solscan.io/token/${d.mint}`} target="_blank" rel="noreferrer" className="font-medium hover:underline" title={d.name || d.mint}>
                        {d.symbol || short(d.mint)}
                      </a>
                      <span
                        title={STATUS[d.status].tip}
                        className={`rounded-full px-2 py-0.5 text-[11px] ${d.status === "unsure" ? "bg-amber/10 text-amber" : "bg-loss/[0.08] text-loss-ink"}`}
                      >
                        {STATUS[d.status].label}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 text-right tnum text-ink-2">{fmtAmount(d.amount)}</td>
                  <td className="py-2.5 text-right tnum text-ink-2">{d.costUsd == null ? "unknown" : local(d.costUsd)}</td>
                  <td className="py-2.5 text-right tnum text-ink-2">{d.priceUsd == null ? "no price" : local(d.valueUsd)}</td>
                  <td className="py-2.5 text-right tnum font-medium text-loss-ink">
                    {d.lossUsd == null ? <span className="font-normal text-ink-3">–</span> : money(d.lossUsd * rateNow, currency, { signed: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.empty.length > 0 && (
        <label className="mt-4 flex items-start gap-2.5 text-sm text-ink-2">
          <input type="checkbox" checked={includeEmpty} onChange={(e) => (setIncludeEmpty(e.target.checked), setConfirming(false))} className="mt-0.5 h-4 w-4 accent-[var(--color-note)]" />
          <span>
            Also close <span className="font-medium text-ink">{data.empty.length} empty token accounts</span> (balance 0), holding {sol(totals.emptyRent)} of rent.
          </span>
        </label>
      )}

      <div className="mt-5 border-t border-rule pt-5">
        <h4 className="text-sm font-semibold">Burn and close, get the rent back</h4>
        <p className="mt-1 max-w-[70ch] text-sm text-ink-2">
          Every token account locks about 0.002 SOL of rent. Burning a dead token and closing its account sends that SOL back to you, signed by your wallet. The burn is permanent.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {!connected ? (
            <WalletButton tone="paper" />
          ) : !mine ? (
            <p className="text-sm text-ink-2">The connected wallet isn&apos;t {short(address)}. Connect that wallet to close its accounts.</p>
          ) : n === 0 ? (
            <p className="text-sm text-ink-2">Pick at least one token above.</p>
          ) : !confirming ? (
            <button
              onClick={() => setConfirming(true)}
              disabled={run.state === "signing"}
              className="inline-flex items-center gap-2 rounded-full bg-note px-4 py-2.5 text-sm text-on-note transition-transform duration-300 ease-[var(--ease-spring)] active:scale-[0.98] disabled:opacity-55"
            >
              <Skull size={18} weight="light" /> Close {n} account{n === 1 ? "" : "s"} · get back {sol(totals.rent)}
            </button>
          ) : null}
        </div>

        {mine && confirming && n > 0 && (
          <div role="alertdialog" aria-labelledby="burn-confirm" className="mt-3 rounded-2xl bg-loss/[0.06] p-4 text-sm ring-1 ring-loss/20">
            <p id="burn-confirm" className="flex items-center gap-2 font-medium text-loss-ink">
              <Warning size={18} weight="light" /> This can&apos;t be undone.
            </p>
            <p className="mt-1 text-ink-2">
              {burning > 0 && (
                <>
                  Burns all of {totals.chosen.map((d) => d.symbol || short(d.mint)).join(", ")} in this wallet
                  {includeEmpty && data.empty.length ? `, and closes ${data.empty.length} empty accounts` : ""}.{" "}
                </>
              )}
              {burning === 0 && `Closes ${data.empty.length} empty accounts. `}
              You get back about {sol(totals.rent)}, minus network fees. Your wallet will ask you to sign {Math.ceil(n / PER_TX)} transaction{Math.ceil(n / PER_TX) === 1 ? "" : "s"}.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={burnAndClose} disabled={run.state === "signing"} className="rounded-full bg-loss px-4 py-2 text-sm text-white disabled:cursor-wait disabled:opacity-60">
                {run.state === "signing" ? `Waiting for your wallet… (${run.sigs.length} of ${Math.ceil(n / PER_TX)})` : "Burn and close"}
              </button>
              <button onClick={() => setConfirming(false)} disabled={run.state === "signing"} className="rounded-full px-4 py-2 text-sm text-ink-2 ring-1 ring-rule hover:text-ink">
                Cancel
              </button>
            </div>
          </div>
        )}

        {run.state === "done" && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-gain-ink">
            <CheckCircle size={16} weight="light" /> Done. The list above has been refreshed.
          </p>
        )}
        {run.error && <p className="mt-3 text-sm text-loss-ink">{run.error}</p>}
        {run.sigs.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-3 text-sm">
            {run.sigs.map((s, i) => (
              <a key={s} href={`https://solscan.io/tx/${s}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-note underline">
                Transaction {i + 1} <ArrowUpRight size={14} weight="light" />
              </a>
            ))}
          </p>
        )}

        <p className="mt-4 max-w-[70ch] text-xs text-ink-3">
          A burn happens on the day you sign it, so the loss belongs to that tax year. Many countries let you claim a loss on a token that has become worthless or that you&apos;ve disposed of; some don&apos;t. Check your local rules. Not tax advice. Prices and costs from CoinGecko; balances from Solana.
        </p>
      </div>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <section aria-labelledby="dead-title" className="rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06]">
      <div className="rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">
        <h3 id="dead-title" className="flex items-center gap-2 text-[15px] font-semibold">
          <Skull size={18} weight="light" className="text-serial" /> Dead tokens you still hold
        </h3>
        {children}
      </div>
    </section>
  );
}
