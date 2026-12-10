// A banknote-style guilloche rosette drawn from the wallet's own year.
// One ring per month: the ring's wave grows with that month's net result,
// gain months in the plate's light ink, loss months in serial red.
// The serial (report hash) sets lobes and phase, so two reports never match.

function ringPath(cx, cy, r, amp, lobes, phase, steps = 360) {
  let d = "";
  let len = 0;
  let px;
  let py;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const rr = r + amp * Math.sin(lobes * t + phase) + amp * 0.35 * Math.sin((lobes + 3) * t - phase);
    const x = cx + rr * Math.cos(t);
    const y = cy + rr * Math.sin(t);
    d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    if (i) len += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return { d: d + "Z", len: Math.ceil(len) };
}

function seedBytes(hex = "") {
  const out = [];
  for (let i = 0; i < 16; i++) out.push(parseInt(hex.slice(i * 2, i * 2 + 2) || "7f", 16));
  return out;
}

export default function Rosette({
  months = Array(12).fill(0),
  seed = "",
  size = 240,
  gainColor = "#cfe5dc",
  lossColor = "#f2a2a6",
  quietColor = "rgba(207,229,220,0.35)",
  animate = true,
  title = "Security pattern drawn from this report",
}) {
  const b = seedBytes(seed);
  const c = size / 2;
  const max = Math.max(...months.map((m) => Math.abs(m)), 1e-9);
  const rings = months.map((v, i) => {
    const r = size * 0.16 + i * (size * 0.024);
    const strength = Math.abs(v) / max;
    const amp = v === 0 ? size * 0.004 : size * (0.008 + 0.03 * strength);
    const lobes = 8 + (b[i] % 6) + (i % 3);
    const phase = (b[(i + 5) % 16] / 255) * Math.PI * 2;
    const { d, len } = ringPath(c, c, r, amp, lobes, phase);
    const color = v > 0 ? gainColor : v < 0 ? lossColor : quietColor;
    return { d, len, color, delay: i * 70 };
  });

  // Central hub: a fixed epitrochoid flower, the "watermark" of every SolTally report.
  const hub = ringPath(c, c, size * 0.08, size * 0.03, 7 + (b[15] % 4), b[3] / 40);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={animate ? "engrave" : undefined}
    >
      <title>{title}</title>
      <path d={hub.d} fill="none" stroke={gainColor} strokeOpacity="0.55" strokeWidth="0.6" style={{ "--len": hub.len }} />
      {rings.map((r, i) => (
        <path
          key={i}
          d={r.d}
          fill="none"
          stroke={r.color}
          strokeWidth="0.75"
          strokeLinejoin="round"
          style={{ "--len": r.len, animationDelay: `${r.delay}ms` }}
        />
      ))}
    </svg>
  );
}
