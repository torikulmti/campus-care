# Smart Campus IS — Design System & UI/UX Specification

## 1. Brand Identity & Design Philosophy

**Product**: Smart Campus Complaint and Service Management System (`Smart Campus IS`)  
**Institution Context**: Rabindra Maitree University — Campus Operations & Student Service Desk  
**Design Ethos**: Editorial operational clarity. Every visual element exists to help students submit issues effortlessly and help campus administrators triage, track, and resolve recurring facility problems without noise.

### Core Principles
- **Purpose Over Decoration**: No decorative status dots, no nested cards-within-cards, no static pill clutter around metadata, and no fabricated telemetry widgets.
- **60–30–10 Color Discipline**: 60% calm neutral canvas, 30% structured elevation and typography, 10% warm ember brand accent concentrated at primary actions and active navigation states.
- **Accessible by Construction**: WCAG 2.2 AA contrast across light and dark modes (≥ 4.5:1 normal text, ≥ 3:1 large text/UI icons), keyboard-navigable controls, visible `:focus-visible` outlines, and `prefers-reduced-motion` support.
- **Responsive Craft**: Mobile-first adaptations—compact card stacks and slide-over drawer navigation on mobile, full high-density operational data tables and persistent sidebar workspace on desktop.

---

## 2. Color System & Semantic Tokens

Built around the brand foundation:
- **Brand Primary**: `#F87941` (Ember Coral)
- **Brand Secondary**: `#F9B095` (Warm Apricot)

Because `#FFFFFF` text on raw `#F87941` yields 2.75:1 contrast, interactive filled buttons in light mode use an AA-calibrated brand ink pair: deepened ember (`#C84B17`, 5.15:1 with `#FFFFFF`) for white-text buttons and `#F87941` with deep obsidian text (`#18120F`, 7.1:1) or as high-contrast accents, icons, active borders, and dark-mode primary highlights (`#F87941` on `#11100F` = 7.3:1).

### Light Theme (`:root`)
| Token | Hex | Role | Contrast / Notes |
| --- | --- | --- | --- |
| `--bg-canvas` | `#FAF9F7` | Page background canvas | Warm alabaster (<4% saturation) |
| `--bg-surface` | `#FFFFFF` | Cards, sidebar, header, drawer | Single-elevation flat surface |
| `--bg-subtle` | `#F3EFEA` | Table headers, segmented control track, hover | Subtle warm separation |
| `--border-hairline` | `#E6DFD8` | 1px structural dividers & borders | Crisp separation without heavy shadows |
| `--text-primary` | `#1A1715` | Primary headings & body text | 15.6:1 on white |
| `--text-secondary` | `#554E48` | Descriptions, metadata, secondary labels | 7.8:1 on white |
| `--text-muted` | `#706760` | Captions, placeholders, timestamps | 5.2:1 on white (AA) |
| `--brand-primary` | `#F87941` | Brand mark, chart primary, active bars | Signature identity |
| `--brand-primary-strong` | `#C84B17` | Filled CTA button background (light) | 5.15:1 with `#FFFFFF` |
| `--brand-primary-hover` | `#B23F10` | Filled CTA button hover (light) | 6.2:1 with `#FFFFFF` |
| `--brand-secondary` | `#F9B095` | Secondary highlight, subtle gradient stops | Soft brand warmth |
| `--brand-tint` | `#FEF1EA` | Active nav wash, focused icon tint | Soft surface wash |

### Dark Theme (`.dark`)
Professionally calibrated warm obsidian palette—never a mechanical inversion of light mode.

| Token | Hex | Role | Contrast / Notes |
| --- | --- | --- | --- |
| `--bg-canvas` | `#11100F` | Page background canvas | Deep warm obsidian |
| `--bg-surface` | `#1A1816` | Cards, sidebar, header, drawer | Δ < 6% luminance from canvas |
| `--bg-subtle` | `#24211E` | Inputs, table headers, segmented track | Clean surface hierarchy |
| `--border-hairline` | `#302C28` | 1px structural borders | Subtle warm hairline |
| `--text-primary` | `#F5F1EC` | Primary headings & body text | 15.2:1 on `#1A1816` (+0.01em optical tracking) |
| `--text-secondary` | `#BDB4AC` | Descriptions, table cells | 8.4:1 on `#1A1816` |
| `--text-muted` | `#9A9087` | Captions, placeholders, timestamps | 5.4:1 on `#1A1816` (AA) |
| `--brand-primary` | `#F87941` | Primary brand fill & accent | 7.1:1 with `#18120F` text |
| `--brand-primary-strong` | `#F87941` | Filled CTA button background (dark) | Paired with `#18120F` dark ink |
| `--brand-primary-hover` | `#FA8F5E` | Filled CTA button hover (dark) | Smooth tactile brightness |
| `--brand-secondary` | `#F9B095` | Secondary chart / subtle highlight | 10.2:1 on `#1A1816` |
| `--brand-tint` | `rgba(248, 121, 65, 0.14)` | Active nav wash | Subtle luminous tint |

### Semantic Status Palette (Always Paired With Text + Icon)
- **Pending**: Light `#B45309` / Dark `#FBBF24` (`Clock` icon + "Pending")
- **In Progress**: Light `#1D4ED8` / Dark `#60A5FA` (`RefreshCw` / `Wrench` icon + "In Progress")
- **Resolved**: Light `#15803D` / Dark `#4ADE80` (`CheckCircle2` icon + "Resolved")
- **Error / Destructive**: Light `#B91C1C` / Dark `#F87171` (`AlertCircle` icon)

---

## 3. Typography & Spacing Scale

### Font Families (2+1 Rule via `next/font/google`)
- **Display & Headings**: `Plus Jakarta Sans` (Weights `500`, `600`, `700`)
- **Body & UI Controls**: `DM Sans` (Weights `400`, `500`, `600`)
- **Numeric Data, Reference IDs & Timestamps**: `JetBrains Mono` (Weights `400`, `500`) with `font-variant-numeric: tabular-nums`

### Type Scale
- **Page Title**: `1.5rem` – `1.75rem` (24–28px), weight `700`, tracking `-0.025em`, `text-wrap: balance`
- **Section Heading**: `1.0625rem` (17px), weight `600`, tracking `-0.015em`
- **KPI Metric Figure**: `2rem` (32px), `JetBrains Mono` / tabular numerals, weight `600`, line-height `1.1`
- **Body & Table Cell**: `0.875rem` – `0.9375rem` (14–15px), line-height `1.55`
- **Metadata & Caption**: `0.75rem` – `0.8125rem` (12–13px), never all-caps shouting

### Spacing & Radius Math
- **Base Grid**: 4px (`0.25rem`)
- **Container Outer Padding**: `20px` (mobile) / `24px–32px` (desktop), always ≥ inner child gaps (`12px–16px`).
- **Radius Scale**:
  - Cards / Panels / Drawers: `12px` (`rounded-xl`)
  - Inputs / Buttons / Nav items: `8px` (`rounded-lg`)
  - Inner nested chips / progress bars: `4px` (`rounded`) following `r_inner = r_outer - padding`
- **Shadows**: Flat hairline borders in standard surfaces; soft directional shadow (`0 12px 32px -8px rgba(26, 23, 21, 0.14)`) reserved strictly for overlays (drawers, modals, toasts).

---

## 4. Gradients & Visual Effects
- **Brand Signature Gradient**: `linear-gradient(135deg, #F87941 0%, #F9B095 100%)` — used exclusively for the geometric brand emblem, subtle top accent progress bars, and hero sign-in ambient mesh (at ≤ 8% opacity).
- **Zero-Clutter Discipline**: No glassmorphism blur over readable text, no neon outer glows, and no animated gradient borders.

---

## 5. Component Specifications

- **Workspace Shell**: Fixed `256px` left sidebar on desktop (`lg:`), collapsible off-canvas drawer on `< lg` viewports. Sticky `60px` top bar with breadcrumb trail on the left, compact controls (Theme Toggle + Primary CTA) on the right—strictly `< 15%` mobile viewport height.
- **KPI Metric Strip**: 4-column responsive grid (`grid-cols-2 lg:grid-cols-4`) displaying Total, Pending, In Progress, and Resolved counts with tabular figures and hairline proportion indicators.
- **Data Tables & Mobile Cards**: Compact 44px rows on desktop with keyboard-focusable row actions; cleanly adapted stacked cards on `< md` viewports to eliminate horizontal scrolling.
- **Metadata Formatting**: Clean unboxed inline text separated by `·` (e.g., `Classrooms · Room 304 · Nov 28, 2026`). Interactive filter controls use segmented button groups (`bg-[var(--bg-subtle)]`).
- **Complaint Detail Drawer**: Slide-over panel (`max-w-xl`) showing full issue metadata, description, optional image evidence, chronological update timeline, and role-gated Admin Status Update form.
- **Forms**: Validated with `react-hook-form` + `zod`, explicit `<label>` associations, `aria-invalid` / `aria-describedby` error messaging, live character count, drag-and-drop image upload with client-side compression and preview.

---

## 6. Responsive Breakpoints
- **Mobile**: `< 640px` (`390px` verified baseline) — drawer nav, 2-col KPI strip, stacked complaint cards, 44px min touch targets.
- **Tablet**: `640px – 1023px` — collapsible sidebar, 2-col dashboard grids, comfortable form widths.
- **Laptop / Desktop**: `1024px – 1439px` & `≥ 1440px` — persistent 256px sidebar, 12-column analytical dashboard layout, full tabular complaint management grid.

---

## 7. Motion & Interaction Guidelines
- Powered by `motion/react` with compositor-only properties (`transform`, `opacity`).
- Micro-interactions (hover, press, focus): `150ms` with settling ease `[0.16, 1, 0.3, 1]`.
- View transitions & drawers: `200ms–240ms`, automatically minimized when `prefers-reduced-motion: reduce` is active.
- Zero-latency content availability: KPIs, tables, and forms render immediately without scroll-reveal gating.

---

## 8. Accessibility (WCAG 2.2 AA)
- Semantic landmarks: `<aside>`, `<header>`, `<nav>`, `<main>`, `<section>`, `<dialog>`/`role="dialog"`.
- Skip-to-content link, roving/natural keyboard tab order, Escape key dismissal for drawers/modals.
- Descriptive `aria-label` on all icon-only controls; unique accessible names for every row action.
- Live status announcements (`role="status"` / `sonner` accessible toasts) for form submissions and status updates.
