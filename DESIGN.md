# DESIGN.md — مِضمار (Midmar LifeOS)

> **Who reads this:** every human and AI agent that writes UI in this repo. If something here conflicts with a component you see in the codebase, **this file wins** — the codebase contains legacy debt (see §9).
> **Source of truth for values:** `src/index.css` `@theme`. This file explains *how* and *why* to use them.
> Status legend: **[LIVE]** = token exists today · **[PROPOSED]** = approved direction, not yet in `index.css` (RFC-001 Wave 3).

---

## 1. Product character

Midmar is a calm, local-first life OS for Muslim knowledge workers. It should feel like a **well-made instrument**, not a game or a marketing site.

- **Calm over hype.** No glow, no purple→blue gradients, no "✨ 80+" labels. Delight is earned at moments of completion, not sprinkled everywhere.
- **One clear next action.** Every screen answers "what should I do now?" before anything else (circadian-aware Next Best Action).
- **Arabic first.** Layout, typography and iconography are designed RTL-first; English is the adaptation.
- **Sacred content is treated with dignity.** Qur'an/hadith text gets space, the Amiri face, generous line-height, and no decorative noise around it.

Two modes:
| Mode | Used for | Surface |
|---|---|---|
| **Operate** | dashboards, trackers, stations | light `habit-bg` canvas, pastel bento cards, obsidian stage for the hero |
| **Sanctuary** | Qur'an, adhkar, audio majlis | obsidian / deep surfaces, Amiri, minimal chrome |

---

## 2. Color

### 2.1 Roles [LIVE]
| Role | Token | Hex | Use |
|---|---|---|---|
| Canvas | `habit-bg` | #f7f7f7 | app background |
| Stage | `habit-obsidian` | #141517 | hero cards, dock, sanctuary |
| Success / primary action fill | `habit-green-ink` | #138508 | **white text allowed** |
| Success accent (no text on it) | `habit-emerald` / `habit-green` | #1eb814 | rings, dots, icons only |
| Energy accent fill | `habit-flame-ink` | #cc4400 | **white text allowed** |
| Energy accent (no text on it) | `habit-flame` | #ff5500 | icons, streak flame |
| Info | `habit-teal-ink` | #02789a | links, info chips |
| Pastel surfaces | `habit-mint-soft`, `habit-mint`, `habit-lavender`, `habit-rose`, `habit-amber` | — | bento cards, never for text |
| On-dark accents | `habit-violet-glow`, `habit-teal-glow` | — | text/strokes on obsidian only |
| Gold | `habit-gold` | #f59e0b | Ijazah / milestone moments only |

### 2.2 Rules
1. **No raw hex in `className` or `style`.** Use tokens. If a color is missing, add a token to `@theme` in the same PR.
2. **White text only on `*-ink` tokens or obsidian.** Never on `habit-emerald` (#1eb814 ≈ 2.6:1, fails AA) or `habit-flame`.
3. **Neutrals: use `zinc` only** (plus `zinc-850`) in new code. Do not mix `slate`, `gray`, `neutral`. *(Legacy: `--text-main` #0f172a and scrollbars are slate — migrate when touched.)*
4. Text on pastel surfaces uses `zinc-900`/`zinc-700` or the matching `*-ink-deep`.
5. [PROPOSED] `habit-indigo: #5448e8` — referenced by the design skill but missing from `@theme`; add before using. Off-palette values like `#a824e0` are banned.
6. **No text on gold (#f59e0b ≈ 2.1:1) or on pastel bento fills in white.** Gold is for icons/borders/ribbons.
7. Other live tokens: `habit-teal` (accent, no white text — use `habit-teal-ink`) · `habit-violet` (#9000ff, accent only; on dark use `habit-violet-glow`) · `habit-lime` (highlight fills, dark text only) · `brand-50…950` (**deprecated** — legacy emerald scale; use `habit-*`) · `habit-primary` #0022ff (**restricted** — links/focus only, never a second brand color).
8. **Glow** (`.glow-*`, `ring-glow-*`, `animate-glow-pulse`): allowed **only on obsidian/Sanctuary surfaces** for live states (now-playing, active prayer). Never on light canvas.
9. **Dark mode:** every new surface defines light and `dark:` states (and must look right under the 4 `palette-*` classes). No component may be light-only.

---

## 3. Typography

### 3.1 Families [LIVE]
| Token | Family | Use |
|---|---|---|
| `font-sans` | IBM Plex Sans Arabic → Plus Jakarta Sans | all UI |
| `font-quran` / `font-serif` | Amiri | Qur'an, hadith, poetry, duas |
| `font-mono` | JetBrains Mono | timers, codes |

Fonts are self-hosted (fontsource). Never add a Google Fonts `<link>` or a new family without Art Director approval.

### 3.2 Arabic rules (non-negotiable)
- **Weight ≤ 700 in source code.** Do not write `font-black` / `font-extrabold` / `font-[800]`. (CSS caps them in RTL as a safety net — that is not permission.)
- **No `tracking-*` on Arabic** text. Letter-spacing breaks cursive joining.
- **Vocalized text (tashkeel) ≥ 2.2 line-height:** use `.quranic-text` / `.tashkeel-text`; poetry `.poetic-calligraphy` (2.5). Body Arabic ≥ 1.8.
- **Never clip tashkeel:** no `leading-none` / `leading-tight`, and no `truncate` / `line-clamp-*` / fixed height + `overflow-hidden` on vocalized text.
- Small Arabic text (≤ 12px) is capped at weight 600 by CSS (`index.css`); when `text-micro` ships, add it to that selector.
- **Amiri exists only in 400 and 700** — never request other weights (no faux bold).
- Numbers: `tabular-nums`; wrap LTR numerics/times inside RTL with `<bdi dir="ltr">`.
- **Numeral policy:** Western digits (0–9) for all UI data (times, counters, stats) in both locales; Arabic-Indic (٠–٩) only inside Qur'anic/classical text (e.g. ayah markers). *(Owner may revisit.)*

### 3.3 Scale [PROPOSED]
| Token | Size | Use |
|---|---|---|
| `text-micro` | 11px | meta, badges — **floor; 9px/10px are banned** |
| `text-xs` | 12px | captions |
| `text-sm` | 14px | secondary body |
| `text-base` | 16px | body |
| `text-lg` | 18px | card titles |
| `text-xl`–`text-3xl` | 20–30px | section / hero |

Labels: ≤ ~5 Arabic words. No emoji inside labels of controls.

---

## 4. Space, radius, elevation

- Spacing: Tailwind 4px scale only (`p-3`, `gap-4`…). No `p-[13px]`.
- **Radius [PROPOSED]:** `--radius-control: 14px` (buttons, inputs, chips-lg) · `--radius-card: 24px` (cards, bento) · `--radius-sheet: 28px` (sheets, modals) · `rounded-full` (pills, avatars). Nothing else (`18/22px` are legacy).
- Elevation [LIVE]: `--shadow-photometric-sm|md|lg` — currently declared in `:root`, not `@theme`, so use `shadow-(--shadow-photometric-md)` until they are moved into `@theme`. No ad-hoc `shadow-[...]`.
- Named radius exceptions (legacy, keep but don't copy): `habitline-pill-shell` 20px, `celestial-stage-curve` 36px.
- **No cards inside cards.** Group with spacing and section headers instead.

---

## 5. Layout & RTL

- **Logical properties only:** `ms-/me-/ps-/pe-/start-/end-/text-start/text-end`. Never `ml-/mr-/pl-/pr-/left-/right-/text-left/text-right` (except for intentionally physical things like a progress fill direction — comment why).
- Directional icons (chevrons, arrows, back) must flip: `rtl:-scale-x-100` or the `Icon directional` primitive.
- Design at **360 / 390 / 430 px** widths first; desktop is an enhancement.
- Respect safe areas (`env(safe-area-inset-*)`) on dock, sheets and headers.
- **Swipe sanctity:** horizontal swipe navigates stations. Never add `data-no-swipe` to outer wrappers — put it **on the inner horizontal scroller itself**. Never set `touch-action: none` / `pan-y` on station wrappers. Sheets drag on the Y axis only.

---

## 6. Motion

| Token | Value | Use |
|---|---|---|
| `--ease-signature` [LIVE] | cubic-bezier(0.16, 1, 0.3, 1) | default enter/move |
| `--ease-spring-pop` [LIVE] | cubic-bezier(0.34, 1.56, 0.64, 1) | small pops (badges, checks) |
| Spring preset [PROPOSED] | `{ stiffness: 400, damping: 30 }` | Motion `layout`, `layoutId`, sheets |
| Durations [PROPOSED] | fast 160ms · base 280ms · slow 420ms | — |
| Press feedback | `scale: 0.97` | one value app-wide for new code (legacy: `tap-spring` 0.95, `bento-press` 0.975, `interactive-card` 0.985 — converge when touched) |

Rules: animate `transform`/`opacity` only · honor `prefers-reduced-motion` · no `setTimeout`-driven fake animations · list add/remove uses AutoAnimate · enter/exit uses `AnimatePresence`.

---

## 7. Interaction & feedback

- **Touch targets ≥ 44×44 px** (use the `touch-target` utility / `IconButton`). Close buttons included. ⚠️ `touch-target` uses `::after` — it breaks if the element already uses `::after` or a parent has `overflow-hidden`; size the element itself in those cases.
- **Focus:** never `outline-none` without a visible replacement; use the existing two-tone `--focus-ring`.
- Every completion gives **tri-modal feedback**: visual (state change) + haptic (`vibrationService`) + optional sound (`soundSynth`). Confetti only for meaningful milestones (prayer on time, habit streak), fired from the tap origin.
- **Toasts:** one system (Sonner) — never hand-rolled toast state.
- **Overlays:** only via `Overlay` → `Modal` / `Sheet` primitives (portal, focus trap, Esc, scroll-lock, `role="dialog"` + `aria-modal` + label, dismiss on backdrop **pointerdown start**). Never write a new `fixed inset-0` outside `src/ui/`.
- Icons: **lucide only.** Emoji are content (in user text, celebrations), never UI icons or arrows. Close = `X` icon, not `✕`.
- **Only directional icons flip in RTL** (chevrons, arrows, back/forward). Never flip media play/pause, clocks, checks, or logos.
- Every interactive element has an accessible name (`aria-label` for icon-only).

---

## 8. Primitives (target set — `src/ui/`)

| Primitive | Notes |
|---|---|
| `Overlay` | base: portal, scroll-lock, focus, Esc, z-scale |
| `Modal` / `Sheet` | `variant: light \| obsidian`; Sheet drags on Y only. ⚠️ `index.css` force-centers any `[role=dialog].fixed.inset-0` at ≤767px — `Sheet` must be exempted (scope that rule to `Modal`) |
| `Button` / `IconButton` | sizes sm/md/lg, 44px hit area built-in; intents primary (green-ink), accent (flame-ink), neutral, ghost; IconButton requires `aria-label` |
| `Card` | wraps live classes: `surface-card-3d`, `bento-3d-{mint,lavender,rose,amber,sky}`, `celestial-obsidian-stage` |
| `Chip` / `SegmentedControl` | `layoutId` indicator, spring preset |
| `ListRow` | leading icon, title, meta, auto-flipping trailing chevron |
| `ArabicText` | `body` / `ayah` (2.2, Amiri) / `poetry` (2.5); weight ≤ 700 enforced by type |
| `Icon` | lucide wrapper with `directional` prop |
| `SectionHeader`, `Badge` | — |

Live surface classes these primitives must reuse (not re-invent): `modal-surface`, `sheet-surface`, `menu-surface`, `dock-obsidian`.

**z-index scale [PROPOSED]:** dock 40 · header 50 · overlay 100 · toast 110. No `z-[120]`.

---

## 9. Legacy & migration policy

The codebase predates this file (≈1,750 raw hex values, 618 `font-black`, 144 hand-rolled overlays at the time of writing).
- **Do not mass-rewrite.** Migrate a component **when you touch it** for another reason.
- New code must comply 100%. CI guardrails (ratchet) will block *new* violations.
- Large visual changes to the Home dashboard IA require Owner approval (Level 4).

---

## 10. PR checklist (copy into PR description)

- [ ] No raw hex / arbitrary color, radius, shadow, or `text-[Npx]` in new code
- [ ] Overlays via `Overlay`/`Modal`/`Sheet` only; dialog role, label, Esc, focus return
- [ ] Touch targets ≥ 44px; icon-only buttons have `aria-label`
- [ ] Arabic weight ≤ 700 in source; vocalized text ≥ 2.2; no `tracking-*` on Arabic
- [ ] Tashkeel never clipped (no `leading-tight`/`truncate`/`line-clamp` on vocalized text)
- [ ] Light + dark states verified (and `palette-*` variants)
- [ ] Visible focus state (no bare `outline-none`)
- [ ] Logical properties only; directional icons flip in RTL; no emoji as UI icons
- [ ] White text only on `*-ink` tokens or obsidian (WCAG AA)
- [ ] Motion uses tokens, transform/opacity only, reduced-motion honored
- [ ] Horizontal station swipe still works; no `data-no-swipe` on wrappers
- [ ] Verified at 360/390/430 px, ar + en
- [ ] One primary action per card

---

## 11. Google official design skills & references (by priority)

> **Conflict rule:** if any external template or guide conflicts with §§1–10 above, **Midmar `DESIGN.md` wins** (especially Arabic weight ≤700, tashkeel ≥2.2, RTL logical properties, calm identity, and mobile GPU performance).

### Tier 1 — Core standards (apply on every UI task)
| # | Resource | Why it matters for Midmar | Install / access |
|---|---|---|---|
| 1 | [gemini-frontend-design](https://github.com/google-gemini/demolab/tree/main/skills/gemini-frontend-design) | Purpose-driven first screens (utility/dashboard, not marketing fluff), strong hierarchy, anti-generic UI | `npx skills add google-gemini/demolab --skill gemini-frontend-design` |
| 2 | [modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance) | Chrome team Baseline CSS/HTML/JS/animation patterns; avoids legacy hacks in PWA & Capacitor WebView | `npx skills add GoogleChrome/modern-web-guidance` |
| 3 | [a11y-debugging](https://github.com/ChromeDevTools/chrome-devtools-mcp/tree/main/skills/a11y-debugging) | Accessibility tree, contrast AA, 44px tap targets, focus management | `npx skills add https://github.com/ChromeDevTools/chrome-devtools-mcp --skill a11y-debugging` |
| 4 | [DESIGN.md spec](https://github.com/google-labs-code/design.md) | Standard agent-readable design-system format backing this file | Reference |

### Tier 2 — Workflow & visual craft (when auditing or designing screens)
| # | Resource | Why it matters for Midmar | Install / access |
|---|---|---|---|
| 5 | [extract-design-md](https://github.com/google-labs-code/stitch-skills/tree/main/plugins/stitch-design/skills/extract-design-md) | Keeps `DESIGN.md` synced with live tokens in `src/index.css` during legacy cleanup | `npx skills add google-labs-code/stitch-skills --skill stitch::extract-design-md` |
| 6 | [enhance-prompt](https://github.com/google-labs-code/stitch-skills/tree/main/plugins/stitch-utilities/skills/enhance-prompt) | Turns rough feature ideas into structured specs anchored to `DESIGN.md` | `npx skills add google-labs-code/stitch-skills --skill stitch::enhance-prompt` |
| 7 | [Atmospheric Glass](https://github.com/google-labs-code/design.md/blob/main/examples/atmospheric-glass/DESIGN.md) | Reference only for subtle obsidian/Sanctuary glass layers — avoid heavy `backdrop-blur` stacks on low-end Android | Reference |

### Tier 3 — Responsive foundations & inspiration
| # | Resource | Why it matters for Midmar |
|---|---|---|
| 8 | [web.dev/learn/design](https://web.dev/learn/design) | Responsive layout fundamentals (360/390/430px mobile-first) |
| 9 | [Google AI era visual identity](https://design.google/library/google-ai-era-visual-identity) | Visual inspiration only — do not adopt Google's palette or glows |

### Tier 4 — Optional media generation (non-UI runtime)
| # | Resource | When to use |
|---|---|---|
| 10 | [Nano Banana prompting guide](https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana) | Generating store graphics, posters, or illustrations |
| 11 | [Veo 3.1 prompting guide](https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-veo-3-1) | Generating promo/launch videos only |

See also [`.agents/skills/google-design-references/SKILL.md`](./.agents/skills/google-design-references/SKILL.md) for agent routing.

### Tier 0 — High-leverage engineering & craft additions (recommended alongside Google's 11)
| # | Resource | Why it is even stronger for Midmar | Install / access |
|---|---|---|---|
| A | [`emilkowalski/skills`](https://github.com/emilkowalski/skills) (`emil-design-eng`, `animate`, `learn-taste`) | Motion physics, easing curves, mobile gestures, and micro-detail polish (by the creator of Sonner) | `npx skills@latest add emilkowalski/skills` |
| B | [`vercel-labs/agent-skills`](https://github.com/vercel-labs/agent-skills) (`react-best-practices`, `web-design-guidelines`) | Eliminates waterfalls, re-renders, and bundle bloat + strict UI/a11y audit checklist | `npx skills add vercel-labs/agent-skills` |
| C | [`Cap-go/capgo-skills`](https://github.com/Cap-go/capgo-skills) (`capacitor-best-practices`, `capacitor-plugins`) | Mobile Capacitor architecture, native performance, storage, and plugin usage | `npx skills add Cap-go/capgo-skills` |
| D | [`ionic-team/capacitor-skills`](https://github.com/ionic-team/capacitor-skills) | Official Ionic plugin/migration workflows for Android & iOS | Reference |
| E | [`anthropics/skills`](https://github.com/anthropics/skills/tree/main/skills/frontend-design) (`frontend-design`) | Anti-generic visual direction & intentional typography before coding | Reference |
| F | [`ui-ux-pro-max`](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) / [`taste-skill`](https://github.com/Leonxlnx/taste-skill) | Optional style/palette exploration & viewport self-review (never override Midmar `DESIGN.md`) | Optional |
