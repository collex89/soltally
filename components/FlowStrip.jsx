"use client";

import { Fragment } from "react";
import { Wallet, CalendarBlank, Lightning, ChartBar, ArrowRight } from "@phosphor-icons/react";

const STEPS = [
  [Wallet, "Paste or connect a wallet"],
  [CalendarBlank, "Pick a year and currency"],
  [Lightning, "Every swap gets priced"],
  [ChartBar, "Read your report"],
];

// The four steps from wallet to report. Each one lights up in turn, on a loop.
export default function FlowStrip() {
  return (
    <ol aria-label="How it works" className="grid max-w-[34rem] grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] items-start gap-x-1 sm:gap-x-2">
      {STEPS.map(([Icon, label], i) => (
        <Fragment key={label}>
          <li className="flow-step flex flex-col items-center gap-2 text-center" style={{ "--i": i }}>
            <span className="flow-dot flex h-10 w-10 items-center justify-center rounded-full bg-paper-2 text-ink-2 ring-1 ring-rule">
              <Icon size={18} weight="light" aria-hidden="true" />
            </span>
            <span className="flow-label max-w-[9rem] text-[12px] leading-snug text-ink-3 sm:text-[12.5px]">{label}</span>
          </li>
          {i < STEPS.length - 1 && (
            <li aria-hidden="true" className="flow-arrow mt-[13px] text-ink-3" style={{ "--i": i }}>
              <ArrowRight size={14} weight="bold" />
            </li>
          )}
        </Fragment>
      ))}
    </ol>
  );
}
