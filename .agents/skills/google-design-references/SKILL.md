---
name: google-design-references
description: Prioritized routing guide to Google's 11 official design skills, specs, and media guides integrated with Midmar LifeOS DESIGN.md. Use when designing new UI, auditing accessibility/responsive CSS, syncing design tokens, or generating visual/video assets.
---

# Google Official Design Skills & References (Priority Order)

**Golden Rule:** Read [`DESIGN.md`](../../../DESIGN.md) first. If any external skill, example, or guide conflicts with Midmar's `DESIGN.md` (Arabic weight ≤700, tashkeel ≥2.2 line-height, RTL logical properties, calm identity, mobile WebView performance), **`DESIGN.md` wins**.

## Routing by Task

### Tier 1 — Core Standards (always apply on UI work)
1. **UI structure & anti-generic craft:** `gemini-frontend-design` — https://github.com/google-gemini/demolab/tree/main/skills/gemini-frontend-design
   - Purpose-driven first screen (dashboard/utility, not marketing hero), clear hierarchy, intentional typography/color.
2. **Modern CSS / animation / Baseline APIs:** `modern-web-guidance` — https://github.com/GoogleChrome/modern-web-guidance
   - Prefer modern Baseline CSS/HTML/JS over legacy workarounds and extra dependencies.
3. **Accessibility audits:** `a11y-debugging` — https://github.com/ChromeDevTools/chrome-devtools-mcp/tree/main/skills/a11y-debugging
   - Inspect accessibility tree, WCAG AA contrast, 44×44px touch targets, focus trap/restore, ARIA labels.
4. **Design-system format:** `DESIGN.md` spec — https://github.com/google-labs-code/design.md
   - Structure rules for keeping `DESIGN.md` agent-readable.

### Tier 2 — Workflow & Visual Craft
5. **Syncing docs from code tokens:** `extract-design-md` — https://github.com/google-labs-code/stitch-skills/tree/main/plugins/stitch-design/skills/extract-design-md
6. **Structuring UI briefs before coding:** `enhance-prompt` — https://github.com/google-labs-code/stitch-skills/tree/main/plugins/stitch-utilities/skills/enhance-prompt
7. **Glass surface reference (use sparingly):** Atmospheric Glass — https://github.com/google-labs-code/design.md/blob/main/examples/atmospheric-glass/DESIGN.md

### Tier 3 — Foundations & Inspiration
8. **Responsive design reference:** web.dev Learn Design — https://web.dev/learn/design
9. **Visual identity reading (inspiration only):** Google AI era visual identity — https://design.google/library/google-ai-era-visual-identity

### Tier 4 — Optional Media Guides (not runtime UI)
10. **Image generation prompts:** Nano Banana guide — https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana
11. **Video generation prompts:** Veo 3.1 guide — https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-veo-3-1

## High-Leverage Companion Skills (Non-Google — Strongest for Midmar)

- **Motion, polish & mobile gestures:** `emilkowalski/skills` (`emil-design-eng`, `animate`, `learn-taste`) — https://github.com/emilkowalski/skills
- **React 19 performance & UI audit:** `vercel-labs/agent-skills` (`react-best-practices`, `web-design-guidelines`) — https://github.com/vercel-labs/agent-skills
- **Capacitor mobile & Android best practices:** `Cap-go/capgo-skills` — https://github.com/Cap-go/capgo-skills and `ionic-team/capacitor-skills` — https://github.com/ionic-team/capacitor-skills
- **Intentional frontend direction:** `anthropics/skills` (`frontend-design`) — https://github.com/anthropics/skills/tree/main/skills/frontend-design
- **Optional exploration only:** `ui-ux-pro-max` (https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) and `taste-skill` (https://github.com/Leonxlnx/taste-skill) — never override Midmar `DESIGN.md`.
