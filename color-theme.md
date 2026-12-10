# Color & Theme

Single source of truth: `Codex_nirogi_angular/src/styles.css` (`:root` block). Every component CSS
file should reference these tokens via `var(--token, fallback)` rather than hardcoding hex values —
that fallback pattern is deliberate: it lets a component render sensibly even if a token isn't
(yet) defined at `:root`, and is used throughout the existing category-form CSS files (e.g.
`var(--haryana-orange-300, #f9a87a)`).

## Palette

| Token | Value | Use |
|---|---|---|
| `--app-bg` | `#f8f4ee` | Page background base |
| `--surface` | `#fffdf9` | Card/panel background |
| `--surface-soft` | `#fff1e3` | Secondary panel background |
| `--ink-900` | `#101820` | Highest-contrast text (rarely used directly) |
| `--ink-800` | `#1f2933` | Body text default |
| `--ink-700` | `#3d4b5a` | Secondary text, field labels |
| `--ink-600` | `#637083` | Muted text |
| `--ink-500` | `#7b8794` | Placeholder / disabled text |
| `--haryana-orange-800` | `#a94610` | Darkest brand orange |
| `--haryana-orange-700` | `#d7661d` | Brand orange, hover/active state |
| `--haryana-orange-600` | `#f47a1f` | **Primary brand color** — buttons, active nav, accents |
| `--haryana-orange-100` | `#ffe2c7` | Orange tint background (badges, hints) |
| `--haryana-orange-50` | `#fff7ef` | Faintest orange tint (section headers, hover backgrounds) |
| `--haryana-green-800` | `#0d5a2d` | Darkest green |
| `--haryana-green-700` | `#087a36` | Green, hover/active |
| `--haryana-green-600` | `#169245` | **Secondary/positive color** — success states |
| `--haryana-green-100` | `#dff4e5` | Green tint background |
| `--haryana-green-50` | `#f2fbf4` | Faintest green tint |
| `--teal-*` | aliases of `--haryana-green-*` | Legacy naming — treat as green, don't introduce a separate teal hue |
| `--blue-600` | `#1769d1` | Informational accents only, not a primary brand color |
| `--danger` | `#dc2626` | Errors, destructive actions |
| `--warning` | `#d97706` | Warnings |
| `--success` | `#16a34a` | Success (distinct from brand green — used for status semantics) |
| `--line` | `#f0c7a4` | Default border |
| `--line-strong` | `#df9b62` | Emphasized border |
| `--shadow-soft` | `0 0.85rem 2.2rem rgb(117 78 42 / 0.1)` | Card/panel elevation |

## Typography

`--font-sans: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

Applied globally on `body`. No secondary/display font — weight and size carry hierarchy (section
headers use `700` weight, `0.8rem`–`0.82rem`, uppercase + letter-spacing `0.04em`; body/field text
sits around `0.78rem`–`0.8rem`).

## Conventions

- **Orange = brand/primary/interactive.** Section headers, primary buttons (e.g. the diagnosis
  "Add" button), active nav state, focus outlines (`outline: 3px solid var(--haryana-orange-100)`).
- **Green = positive/success**, used sparingly (e.g. status chips, completed states) — don't use it
  as a second primary color.
- **Red (`--danger` / ad hoc `#c0392b` in category-form CSS) = validation errors only.** Keep error
  text small (`0.72rem`) and bold, not boxed/bannered, matching `.field-error` in the category
  forms.
- Background is a soft radial+linear gradient (see `body` rule in `styles.css`), not a flat color —
  component surfaces (`--surface`) sit visually "above" it with `--shadow-soft`.
- Component-scoped CSS files intentionally **duplicate** the same handful of rules across the six
  `cat{1..6}-form.component.css` files (see `rules.md` §1) — when adjusting shared visual language
  (spacing, radii, new utility classes like `.field-error`, `.diagnosis-list`), replicate the change
  identically across all six rather than trying to consolidate into one shared stylesheet, unless
  you're deliberately refactoring that duplication (not done as of this writing).
