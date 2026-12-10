"use client";

import { useState } from "react";
import { money } from "@/lib/format";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function MonthChart({ months, currency, year }) {
  const [hover, setHover] = useState(null);
  const W = 720;
  const H = 220;
  const pad = { t: 16, r: 8, b: 28, l: 8 };
  const max = Math.max(...months.map((m) => Math.abs(m)), 1e-9);
  const hasNeg = months.some((m) => m < 0);
  const hasPos = months.some((m) => m > 0);
  const innerH = H - pad.t - pad.b;
  const zeroY = pad.t + (hasNeg && hasPos ? innerH / 2 : hasNeg ? 0 : innerH);
  const scale = (hasNeg && hasPos ? innerH / 2 : innerH) / max;
  const slot = (W - pad.l - pad.r) / 12;
  const bw = Math.min(34, slot - 10);

  return (
    <figure className="rounded-[1.75rem] bg-ink/[0.04] p-1.5 ring-1 ring-ink/[0.06]">
      <div className="rounded-[calc(1.75rem-0.375rem)] bg-paper-2 p-5 sm:p-6">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[15px] font-semibold">Net result by month, {year}</h3>
          <span className="text-xs text-ink-3">
            Above the line: gain · below: loss · {currency.toUpperCase()}
          </span>
        </figcaption>
        <div className="relative mt-4">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Monthly net gain or loss for ${year}`}>
            <line x1={pad.l} x2={W - pad.r} y1={zeroY} y2={zeroY} stroke="#9fb3aa" strokeWidth="1" />
            {months.map((v, i) => {
              const x = pad.l + i * slot + (slot - bw) / 2;
              const h = Math.max(Math.abs(v) * scale, v === 0 ? 0 : 2);
              const y = v >= 0 ? zeroY - h : zeroY;
              const r = Math.min(4, h / 2);
              // rounded only on the data end, anchored to the baseline
              const d =
                v >= 0
                  ? `M${x} ${zeroY} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + bw - r} Q${x + bw} ${y} ${x + bw} ${y + r} V${zeroY} Z`
                  : `M${x} ${zeroY} V${y + h - r} Q${x} ${y + h} ${x + r} ${y + h} H${x + bw - r} Q${x + bw} ${y + h} ${x + bw} ${y + h - r} V${zeroY} Z`;
              return (
                <g key={i}>
                  {v !== 0 && <path d={d} fill={v > 0 ? "#0A8F70" : "#C0262D"} opacity={hover === null || hover === i ? 1 : 0.45} />}
                  <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="12" fill="#5d6f6a">
                    {MONTHS[i]}
                  </text>
                  <rect
                    x={pad.l + i * slot}
                    y={pad.t}
                    width={slot}
                    height={innerH}
                    fill="transparent"
                    onPointerEnter={() => setHover(i)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    tabIndex={0}
                    aria-label={`${MONTHS[i]}: ${money(v, currency, { signed: true })}`}
                  />
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-0 rounded-xl bg-ink px-3 py-2 text-xs text-paper shadow-lg"
              style={{ left: `clamp(0px, calc(${((pad.l + hover * slot + slot / 2) / W) * 100}% - 60px), calc(100% - 140px))` }}
            >
              <div className="text-paper/70">
                {MONTHS[hover]} {year}
              </div>
              <div className="mt-0.5 text-sm font-medium tnum">{money(months[hover], currency, { signed: true })}</div>
            </div>
          )}
        </div>
      </div>
    </figure>
  );
}
