# SolTally design

World: banknote security printing, applied to a normal working app. The layout, navigation and controls are standard web components; the world lends only type, palette, density and one signature move.

## Palette (Tailwind tokens in app/globals.css)
- paper #EEF2EC (security paper, ground), paper-2 #F7F9F5 (cards), paper-3 #E2E9E1 (tracks)
- ink #10211E, ink-2 #3C4F4A, ink-3 #5D6F6A, rule #CBD6CD
- note #0F4C45 (banknote green shell: top bar, summary plate), note-2 #0B3A35, note-3 #155E55
- on-note #E6F1EC, on-note-2 #A9C7BE (text on green)
- gain #0A8F70 (chart marks), gain-ink #0B6B55 (gain text)
- loss / serial #C0262D (chart marks, report serial), loss-ink #A51F26 (loss text)
- amber #9A6A00 (estimated cost tags)
Chart pair #0A8F70 / #C0262D passes the dataviz validator on #F7F9F5 (CVD ΔE 9.0).

## Type
Geist (self-hosted via the `geist` package) for everything; Geist Mono only for addresses, serials and hashes. Tabular figures (`.tnum`) on every number.

## Components
- Double-bezel containers: outer `bg-ink/[0.04] p-1.5 ring-1` shell, inner `bg-paper-2` core with concentric radius.
- Pill buttons; the primary CTA nests its arrow in its own circle.
- Tables with sortable headers; tabs as a segmented pill.

## Signature move
The guilloche rosette (components/Rosette.jsx): one ring per month, wave size from that month's net result, loss months in serial red, lobes and phase seeded by the report hash. Paired with the red serial number, which is the report fingerprint that "Stamp on Solana" writes on chain.

## Motion
One authored moment: the summary plate is "pressed" in (clip-path + blur, cubic-bezier(0.22,1,0.36,1)) while the rosette engraves its rings. Respects prefers-reduced-motion.
