// Generates SolTally's icons and link-preview image from the rosette mark.
// Run: node scripts/make-icons.mjs   (uses sharp, which ships with Next.js)
//
// Writes:
//   app/favicon.ico            16, 32, 48 px
//   app/icon.svg               scalable tab icon
//   app/apple-icon.png         180 px, for iOS home screens
//   app/opengraph-image.png    1200 x 630, for link previews (WhatsApp, X, Slack...)
//   app/twitter-image.png      same image, for X cards

import { writeFileSync } from "node:fs";
import sharp from "sharp";

const NOTE = "#0f4c45";
const NOTE_2 = "#0b3a35";
const INK = "#e6f1ec";
const INK_2 = "#a9c7be";
const RED = "#f2a2a6";
const SERIAL = "#c0262d";
const PAPER = "#eef2ec";

// Same curve as components/Rosette.jsx.
function ringPath(cx, cy, r, amp, lobes, phase, steps = 360) {
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const rr = r + amp * Math.sin(lobes * t + phase) + amp * 0.35 * Math.sin((lobes + 3) * t - phase);
    d += `${i ? "L" : "M"}${(cx + rr * Math.cos(t)).toFixed(2)} ${(cy + rr * Math.sin(t)).toFixed(2)}`;
  }
  return d + "Z";
}

// The header mark's seed and months, so the icon matches the site logo.
const SEED = "0f4c45c0262d17806d10211eeef2ec00";
const MONTHS = [1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1, 1];
const bytes = Array.from({ length: 16 }, (_, i) => parseInt(SEED.slice(i * 2, i * 2 + 2), 16));

// rings: how many rings to draw (fewer and bolder at tiny sizes).
function rosette(cx, cy, size, { rings = 12, stroke = 0.75, hubStroke = 0.6, inkOpacity = 1, ampScale = 0.038, hub = true } = {}) {
  const step = rings === 12 ? 1 : 12 / rings;
  const out = [];
  if (hub) out.push(`<path d="${ringPath(cx, cy, size * 0.08, size * 0.03, 7 + (bytes[15] % 4), bytes[3] / 40)}" fill="none" stroke="${INK}" stroke-opacity="${0.6 * inkOpacity}" stroke-width="${hubStroke}"/>`);
  for (let k = 0; k < rings; k++) {
    const i = Math.round(k * step);
    const r = size * 0.16 + (rings === 12 ? i : k * (11 / Math.max(rings - 1, 1))) * (size * 0.024);
    const amp = size * ampScale;
    const lobes = 8 + (bytes[i] % 6) + (i % 3);
    const phase = (bytes[(i + 5) % 16] / 255) * Math.PI * 2;
    const color = MONTHS[i] > 0 ? INK : RED;
    out.push(`<path d="${ringPath(cx, cy, r, amp, lobes, phase)}" fill="none" stroke="${color}" stroke-opacity="${inkOpacity}" stroke-width="${stroke}" stroke-linejoin="round"/>`);
  }
  return out.join("");
}

// A rounded green tile with the mark, like a banknote seal.
function iconSvg(px, detail) {
  const s = 100;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" rx="22" fill="${NOTE}"/>
  ${rosette(50, 50, detail.size || 92, detail)}
</svg>`;
}

// Fewer, calmer, bolder rings as the icon gets smaller, so it stays legible.
const TINY = { rings: 2, stroke: 7, hubStroke: 6, ampScale: 0.018, size: 100 }; // 16 px
const SMALL = { rings: 3, stroke: 4.6, hubStroke: 4, ampScale: 0.02, size: 96 }; // 32 px
const MID = { rings: 5, stroke: 2.8, hubStroke: 2.4, ampScale: 0.024, size: 94 }; // 48 px, svg tab icon
const LARGE = { rings: 9, stroke: 1.5, hubStroke: 1.3, ampScale: 0.026, size: 90 }; // 180 px

const png = (svg) => sharp(Buffer.from(svg)).png().toBuffer();

// ICO with embedded PNGs (supported by every current browser).
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, buf }, i) => {
    const e = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(buf.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += buf.length;
  });
  return Buffer.concat([header, ...images.map((x) => x.buf)]);
}

function ogSvg() {
  const W = 1200;
  const H = 630;
  const font = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${NOTE}"/>
      <stop offset="1" stop-color="${NOTE_2}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <g opacity="0.75">${rosette(1010, 315, 640, { rings: 12, stroke: 1.6, hubStroke: 1.3, ampScale: 0.032 })}</g>

  <g transform="translate(80 92)">
    <rect width="64" height="64" rx="32" fill="${INK}" fill-opacity="0.1" stroke="${INK}" stroke-opacity="0.25"/>
    ${rosette(32, 32, 60, { rings: 5, stroke: 1.8, hubStroke: 1.5, ampScale: 0.024 })}
    <text x="84" y="44" font-family="${font}" font-size="36" font-weight="600" fill="${INK}" letter-spacing="-0.5">SolTally</text>
  </g>

  <text font-family="${font}" font-weight="600" fill="${INK}" font-size="68" letter-spacing="-2">
    <tspan x="80" y="300">Your Solana gains,</tspan>
    <tspan x="80" y="380">priced to the minute.</tspan>
  </text>
  <text x="80" y="450" font-family="${font}" font-size="28" fill="${INK_2}">Every swap, even dead memecoins. In your own currency.</text>

  <rect x="80" y="510" width="246" height="40" rx="8" fill="${PAPER}"/>
  <text x="96" y="538" font-family="Consolas, 'Courier New', monospace" font-size="22" fill="${SERIAL}" letter-spacing="2">ST 5F 0C3A 9E71</text>
  <text x="346" y="538" font-family="${font}" font-size="22" fill="${INK_2}">soltally.vercel.app · Prices by CoinGecko</text>
</svg>`;
}

const ico16 = await png(iconSvg(16, TINY));
const ico32 = await png(iconSvg(32, SMALL));
const ico48 = await png(iconSvg(48, MID));
writeFileSync("app/favicon.ico", ico([
  { size: 16, buf: ico16 },
  { size: 32, buf: ico32 },
  { size: 48, buf: ico48 },
]));
writeFileSync("app/icon.svg", iconSvg(64, MID));
writeFileSync("app/apple-icon.png", await png(iconSvg(180, LARGE)));
const og = await png(ogSvg());
writeFileSync("app/opengraph-image.png", og);
writeFileSync("app/twitter-image.png", og);
writeFileSync("app/opengraph-image.alt.txt", "SolTally: your Solana gains, priced to the minute. Every swap, in your own currency. Prices by CoinGecko.");
writeFileSync("app/twitter-image.alt.txt", "SolTally: your Solana gains, priced to the minute. Every swap, in your own currency. Prices by CoinGecko.");
console.log("icons written");
