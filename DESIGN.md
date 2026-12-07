# DESIGN.md — Minimalist Monochrome + Muted Accent System

## Visual Direction
Minimalist, high-craft interface built on neutral blacks, greys, and crisp whites with generous breathing room and subtle, refined micro-interactions. Color is reserved strictly for small, intentional highlights (active states, primary buttons, and key badges).

## Dual-Theme Color Palette (Dark & Light Mode)

### Dark Mode (Default — Minimalist Black/Grey)
- **Background:** `#0E0E10` (Matte off-black)
- **Elevated Surface / Cards:** `#17171A` (Neutral dark grey)
- **Subtle Hover Surface:** `#1F1F23`
- **Primary Text:** `#F3F3F5` (Crisp off-white)
- **Secondary Text:** `#8E8E95` (Balanced mid-grey)
- **Hairline Borders:** `1px solid #26262B`

### Light Mode (Crisp White Version)
- **Background:** `#FAFAFA` (Clean warm-neutral white)
- **Elevated Surface / Cards:** `#FFFFFF` (Pure white)
- **Subtle Hover Surface:** `#F2F2F4`
- **Primary Text:** `#121214` (Deep ink black)
- **Secondary Text:** `#66666E` (Readable slate grey)
- **Hairline Borders:** `1px solid #E4E4E8`

### Controlled Accent Colors (Use on <10% of the screen)
- **Primary Accent:** `#E05A47` (Muted coral-red) OR `#3B82F6` (Clean cobalt) — use only for primary buttons, active tabs, and small status dots.
- **Secondary Accent (Badges/Tags only):** `#2E9E75` (Muted sage green) and `#D99B26` (Warm amber) at low opacity (`12%` fill with crisp text).

## Typography & Hierarchy (`H1–H5`)
Load **Plus Jakarta Sans** (headings & UI) and **JetBrains Mono** (small metadata/labels). Strictly forbid `Inter`, `Roboto`, and `Arial`.
- **H1 (Page Hero Title):** `clamp(2.25rem, 4vw, 3.25rem)`, weight `600`, line-height `1.15`, letter-spacing `-0.03em`.
- **H2 (Section Headings):** `1.75rem` (`28px`), weight `600`, line-height `1.25`, letter-spacing `-0.02em`.
- **H3 (Card / Group Titles):** `1.25rem` (`20px`), weight `600`, line-height `1.35`.
- **H4 (Subsections / Widget Headers):** `1.05rem` (`17px`), weight `500`, line-height `1.4`.
- **H5 (Eyebrow Labels / Metadata Headers):** `0.75rem` (`12px`), weight `600`, uppercase, letter-spacing `0.06em`, secondary text color.
- **Body Copy:** `1rem` (`16px`), line-height `1.65`, max width `65ch` so lines never stretch too wide.

## Spacing & Layout Rhythm
- **Section Spacing:** `80px–112px` vertical padding between major page sections.
- **Text & Element Gaps:** `16px` between paragraphs, `24px` below headings, and `24px–32px` grid gaps between cards.
- **Corners:** Clean, restrained `6px–8px` border radius across cards, inputs, and buttons.

## Refined Minimalist Effects (Allowed vs. Forbidden)
- **Allowed:** Smooth `180ms cubic-bezier(0.2, 0, 0, 1)` border-color shifts on hover, subtle image zoom (`scale(1.02)`) inside clipped poster/card frames, delicate `1px` top-edge highlights, and smooth theme-toggle transitions.
- **Forbidden:** Flashing/pulsing button lights, neon glows, purple-blue gradients, heavy drop shadows, glassmorphism (`backdrop-blur`), or bouncing animations.
