const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function Progress({ windows, done, trades, stage }) {
  const current = windows[Math.min(done, windows.length - 1)];
  const label = current ? MONTHS[new Date(current.from * 1000).getUTCMonth()] : "";
  return (
    <div className="rounded-[2rem] bg-note-2/90 p-1.5 ring-1 ring-note-2" role="status" aria-live="polite">
      <div className="rounded-[calc(2rem-0.375rem)] bg-note p-6 text-on-note sm:p-8">
        <p className="text-sm text-on-note-2">
          {stage === "trades"
            ? `Reading your swaps · ${label}`
            : stage === "prices"
            ? "Matching costs and exchange rates"
            : "Starting"}
        </p>
        <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] tnum">
          {trades.toLocaleString("en")} <span className="text-lg font-normal text-on-note-2">swaps found</span>
        </p>
        <div className="mt-6 flex gap-1.5" aria-hidden>
          {windows.map((w, i) => (
            <span
              key={w.from}
              className={`h-2 flex-1 rounded-full transition-colors duration-500 ease-[var(--ease-press)] ${
                i < done ? "bg-on-note" : i === done ? "animate-pulse bg-on-note/50" : "bg-on-note/15"
              }`}
            />
          ))}
        </div>
        <p className="mt-3 text-xs text-on-note-2">
          {done} of {windows.length} stretches of 30 days · trades come from CoinGecko&apos;s onchain data
        </p>
      </div>
    </div>
  );
}
