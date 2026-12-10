# Milestone 3 Result — Angular UI Layer (BigBasket-Style Storefront)

**Status: Completed.** Standalone Angular storefront built in `frontend/`;
production build passes (`npm.cmd run build`); unit tests 6/6 passing;
live read-only smoke against the real backend (Turso) verified for
products / coupons / both AI endpoints. No backend or `deploy/` code modified.

## ⚠️ Threshold discrepancy — flagged per instructions (₹499 plan vs ₹1,499 backend)

`_PLAN.md` M3 and `_SPEC.md` FR-2 prose say **“₹499 free delivery / ₹30 fee”**,
but the **verified backend contract** (Milestones 1–2, 33/33 tests,
`backend/src/services/pricing.service.ts`) is:

> **fee ₹10 when `(subtotalInr − discountInr) >= 1499`, else ₹130**
> (`FREE_DELIVERY_THRESHOLD_INR = 1499`)

**The UI uses ₹1,499 / ₹10 / ₹130 everywhere** (progress bar, drawer bill,
checkout totals, hero + footer copy) so displayed totals match
`POST /api/orders` exactly. The rule is centralised in
`frontend/src/app/core/api.config.ts`. Backend code was **not** changed —
if ₹499 is ever intended, flip that one backend constant + its tests and
the one frontend constant together.

## App location & how to build/run

- **App lives in `frontend/`** (new, real Angular app — *not* the root scaffold).
  The root scaffold was used only as the config template (same Angular
  version); root `src/` was left untouched.
- Angular **22.3** standalone components (satisfies “18+”), `strict: true` +
  `strictTemplates: true`, Signals throughout, `apiBaseUrl = 'http://localhost:8000/api'`
  via `API_BASE_URL` injection token (`frontend/src/app/core/api.config.ts`).

```powershell
cd frontend
npm.cmd install    # already done in this workspace (node_modules present); needed on a fresh clone
npm.cmd run build  # production build → frontend/dist/grocery-ai-app
npm.cmd start      # dev server → http://localhost:4200  (backend must be on :8000)
npm.cmd test       # Vitest via @angular/build:unit-test
```

(Plain `npm` is blocked by the PowerShell `npm.ps1` policy here, hence `npm.cmd`.)

## Files created (all inside `frontend/`, plus this report)

| File | Purpose |
|---|---|
| `frontend/package.json`, `package-lock.json`, `angular.json`, `tsconfig*.json`, `.editorconfig`, `.prettierrc`, `.gitignore`, `public/favicon.ico` | Scaffold (copied from root template, then adapted: `strict`, app name/description) |
| `frontend/src/main.ts`, `index.html`, `styles.css` | Bootstrap, title/meta, global styles |
| `frontend/src/app/app.ts` / `app.html` / `app.css` / `app.config.ts` / `app.routes.ts` | App shell (header + router-outlet + footer + drawer/modals), `provideHttpClient(withFetch())`, routes `/`, `/checkout`, `/track`, `/track/:orderNumber` |
| `frontend/src/app/core/api.config.ts` | `API_BASE_URL` token + ₹1,499/₹10/₹130 pricing constants + `computeDeliveryFeeInr` |
| `frontend/src/app/core/format.ts` | `Intl` ₹ formatter, whole-% discount helper, category icons |
| `frontend/src/app/models/catalog.model.ts` | Types mirroring verified backend contracts (products/variants, coupon, order, recipe, substitutes, cart line) |
| `frontend/src/app/services/api.service.ts` | `GET /products`, `POST /coupons/validate`, `POST /orders`, `GET /orders/:n`, `POST /ai/recipe-to-cart`, `POST /ai/substitutes` + friendly error mapping (incl. 409 stock) |
| `frontend/src/app/store/cart.store.ts` | **Signal `CartStore`**: lines keyed by `variantId`, stock caps, localStorage persistence, coupon state (`applyCoupon` HTTP), computed subtotal/discount/delivery-fee/total/free-delivery progress, drawer + AI-overlay signals |
| `frontend/src/app/store/filters.store.ts` | Shared category/search signals (header writes → routed shop reads) |
| `frontend/src/app/components/header/` | Sticky header: brand, Bengaluru location, search input, ✨ AI Recipe, Track Order, cart button + count badge, category chips |
| `frontend/src/app/components/product-card/` | Card: pack-size `<select>`, `% OFF` badge (when MRP > selling), MRP strike + Save, VEG/NON-VEG dot, Organic/In-Stock/Only-X-left/Out-of-Stock tags, ADD ⇄ stepper, OOS → “Find AI substitutes” |
| `frontend/src/app/components/cart-drawer/` | Slide-over drawer: **₹1,499 delivery progress bar**, line steppers/remove, coupon apply/remove, bill (subtotal/discount/fee/total), checkout CTA |
| `frontend/src/app/components/ai-recipe-modal/` | Recipe text + servings + quick prompts → `POST /api/ai/recipe-to-cart`; per-item reason/price, Add / Add-all-to-cart, unmatched-ingredients notice, `llm|offline` source badge |
| `frontend/src/app/components/substitutes-modal/` | `POST /api/ai/substitutes` on open; original OOS item header, ranked alternatives (reason, Same-product tag, % OFF, stock), Add-to-cart |
| `frontend/src/app/pages/shop/` | Hero (₹1,499→₹10 copy + AI CTA), organic/in-stock filters, debounced reload via `effect()` on filter signals, loading/error/empty states, product grid |
| `frontend/src/app/pages/checkout/` | Reactive form (name/phone/email/address/locality/pincode), 4 delivery-slot radios (Express 90 Mins, Today 6–9 PM, Tomorrow 7–10 AM, Tomorrow 12–3 PM), live summary + coupon, `POST /api/orders` → redirect `/track/:orderNumber`, 400/409/network errors surfaced |
| `frontend/src/app/pages/order-tracker/` | Lookup by order number (manual or route param), Confirmed→Packed→Out for Delivery→Delivered timeline, itemised receipt + bill |
| `frontend/src/app/app.spec.ts` | Smoke test (app renders header) + CartStore tests (variant keying, stock cap, ₹1,499 fee rule, clear) — kept in one file, see Verification note |
| `frontend/README.md` | Run/build instructions + threshold note for future readers |

## Verification

- **Production build: PASS** — `npm.cmd run build` in `frontend/`:
  `main` 387.92 kB raw / 97.59 kB transfer, output `frontend/dist/grocery-ai-app`, no warnings.
- **Unit tests: PASS 6/6** — `npm.cmd test` in `frontend/` (1 file, 6 tests).
  Note: with two spec files the Vitest fork workers OOM-crashed in this
  constrained environment (each file passed alone: 2/2 and 4/4), so the
  CartStore tests were merged into `app.spec.ts`; the full suite is green as-is.
- **Live backend smoke (read-only, no order created): PASS** — started the
  M2 Express app in-process (see flag below) against Turso and confirmed:
  `GET /health → ok`; `GET /api/products → 25 products`, nested variant keys
  exactly as typed in the UI; `POST /api/ai/recipe-to-cart`
  (“Masala Dosa & Sambar for 4”) → `source:"offline"`, 6 items, total ₹1160;
  `POST /api/ai/substitutes` (Banana 5 kg, OOS) → 3 substitutes, first =
  Banana 1 kg, `source:"offline"`; `POST /api/coupons/validate` FRESH15 on
  ₹2000 → `{valid:true, discountInr:300}`. UI consumes server variant IDs
  dynamically (Turso IDs are currently offset after reseeds, e.g. Banana 5 kg
  is variantId 145) — nothing is hardcoded.

## Issues / flags for the lead

1. **₹499 vs ₹1,499** — see top section. UI matches the verified backend (₹1,499 → ₹10, else ₹130); plan/spec prose not followed on this point, deliberately.
2. **Backend has no server entry point (out of my scope, not fixed):**
   `backend/src/app.ts` exports the Express app but nothing in `backend/`
   calls `listen()` (`grep '\.listen\(' → no matches`), so `npm start` in
   `backend/` exits immediately and nothing serves `:8000`. The smoke above
   used a throwaway in-process `app.listen(18001)` harness (deleted after).
   M4/lead should add a listen entry (e.g. `server.ts` reading the existing
   `PORT` env, default 8000) — the frontend already targets `http://localhost:8000/api`.
3. **Seed MRP quirk:** most seeded SKUs have `mrpInr < sellingPriceInr`
   (e.g. Alphonso Mangoes MRP ₹199 / selling ₹249), so a positive % OFF is
   impossible on current data. Cards compute the badge honestly (shown only
   when MRP > selling; otherwise price + stock only, never a negative
   discount). Fixing seed pricing belongs to the backend milestone.
4. Coupon discount in the drawer/checkout is optimistic (from
   `POST /api/coupons/validate`); the server re-validates on
   `POST /api/orders` and the UI surfaces any 400/409 message verbatim-ish.
5. Checkout phone validation is UI-stricter than the backend (10 digits,
   starting 6–9); backend still only requires a non-empty string.
6. Nothing committed (repo still untracked on `feat/milestone-1-backend-core`);
   root scaffold, `backend/`, and `deploy/` untouched — only `frontend/`
   written, plus this report at `.docs/_MILESTONE3_RESULT.md`.

## UI refinement — Apple-style frosted/matte glass (BigBasket retained)

Style-only pass (no TS logic, pricing, routes, or API changes — verified by
diff audit: only CSS/`styles:` blocks changed). BigBasket green identity
kept; glass is the neutral surface layer.

- **`frontend/src/styles.css`** — shared design tokens (`--glass-bg*`,
  `--glass-blur*`, `--glass-border*`, layered `--glass-shadow*`, radii,
  `--ease-apple`, `--focus-ring`), soft fixed matte page gradient (pale
  mint/cream → white) so glass has something to refract, `.glass` utility,
  `:focus-visible` rings, solid fallbacks under
  `@supports not (backdrop-filter)` and `prefers-reduced-transparency`,
  plus `prefers-reduced-motion` handling.
- **Header** — frosted sticky bar (blur+saturate), translucent search pill
  with focus ring, matte pill AI/cart buttons, frosted category chips.
- **Shop/hero** — frosted hero + filter panels, soft error panel, 20px
  grid rhythm.
- **Product cards** — frosted card surfaces, translucent `% OFF`/diet
  badges, matte pill ADD/stepper buttons, frosted pack-size select.
- **Cart drawer** — blurred dim backdrop, frosted drawer with sticky
  frosted head + footer, tinted ₹1,499 delivery-progress box, frosted
  line items/steppers/coupon row.
- **AI Recipe + Substitutes modals** — blurred dim backdrop, strong frost
  panels with a subtle pop-in, frosted inputs/chips/item rows, matte
  violet pill CTAs, translucent source/status badges.
- **Checkout** — frosted form + summary panels, frosted inputs/slots
  (active slot tinted green), pill Place-order CTA with soft shadow,
  tinted delivery-progress box, frosted empty state.
- **Order tracker + footer** — frosted lookup pill/card, translucent
  status pill and step dots, frosted footer strip.

Verification: `npm.cmd run build` **PASS** (exit 0; only non-failing
component-CSS budget warnings >4 kB on the largest components, a side
effect of the added `backdrop-filter`/transition declarations; initial
attempts hit machine-wide commit-memory OOM from other apps and passed on
retry). `npm.cmd test` **6/6 PASS**. The running `ng serve` on :4200
hot-recompiled and serves the new styles (HTTP 200); it and backend :8000
were not touched. Caveat: glass depth depends on content behind panels —
over the pale page gradient the effect is intentionally subtle/matte
rather than dramatic.

## UI refinement re-verification — frosted glass audit + final polish

Re-audited the pass above surface-by-surface (all 9 component/page style
blocks + global tokens) and added a small final polish, CSS/template-meta
only — no TS logic, routes, Signals, pricing (₹1,499 rule), or API changes;
no `backend/` or root-scaffold files touched. BigBasket identity retained:
solid `--bb-green-900/700/600`, yellow cart badge, red `% OFF`; glass stays
the neutral surface.

Final polish added this round:

- **`styles.css`** — `color-scheme: light` (native pack-size `<select>` /
  scrollbars render consistently); slim translucent scrollbars scoped to
  `.drawer`/`.modal`/`.categories`; ≤640px media query reducing blur radii
  (24px→16px strong) to avoid scroll jank on low-end phones while keeping
  the matte translucency.
- **Header** — frosted glass tile behind the brand mark; Track-Order link
  is now a pill with frosted hover/active states; yellow cart badge gains
  an inset highlight + shadow (still solid for legibility).
- **Shop** — loading `.state` and empty-results `.empty` are now frosted
  panels (were plain text), matching the error-box/hero treatment.
- **Product card** — pack-size `<select>` uses `--glass-bg-strong` so the
  OS-rendered option list stays fully legible; ADD button drops its own
  nested `backdrop-filter` (card already frosts the page; per-card blur in
  a 25-item grid is the top scroll-jank risk) — translucent fill + solid
  green hover retained.
- **Cart drawer** — line rows drop nested blur (translucent layer over the
  frosted drawer); ≤480px the drawer goes full-width/square-cornered.
  Blurred dim backdrop, sticky frosted head/footer and the ₹1,499
  delivery-progress box unchanged.
- **AI Recipe + Substitutes modals** — ≤640px: tighter padding/radius and
  item rows stack vertically (Add button stays reachable at right).
- **Order tracker** — receipt table row dividers use `--glass-border`
  token instead of a one-off hex.
- **`app.css` footer** — frosted strip now spans full width with padding
  keeping text on the 1240px measure (previously the translucent bg ended
  mid-page at the centered box edge).
- **`index.html`** — `<meta name="theme-color" content="#14532d">`.

Fallbacks (unchanged, re-verified present): `@supports not (backdrop-filter)`
collapses all glass tokens to opaque white; `prefers-reduced-transparency`
and `prefers-reduced-motion` media queries included; `-webkit-backdrop-filter`
paired everywhere; built bundle contains 76 `backdrop-filter` declarations.

Verification (this round, `frontend/`): `npm.cmd run build` **PASS**
(exit 0; main 405.48 kB raw / 98.92 kB transfer; only the known >4 kB
component-CSS *budget warnings* on checkout/cart-drawer/ai-recipe/
product-card — warnings, not errors). `npm.cmd test` **6/6 PASS**
(1 file). `git status`: only `frontend/` UI files + this report modified.

PLAN note for the lead: `.docs/_PLAN.md` (the actual plan file; there is no
`.docs/PLAN.md`) has no frosted-glass checkbox — M3 items are already
`[x]`. Suggested addition under Milestone 3 if wanted:
`- [x] Refine storefront UI with frosted-glass effect (BigBasket retained).`
Not edited here per instructions.

Known limitations: (1) glass depth is intentionally subtle over the pale
page gradient — most visible on the sticky header, drawer and modals over
scrolled content; (2) nested-element blur was deliberately removed from
product-card ADD buttons and cart line rows for scroll performance
(translucency retained); (3) no live browser screenshot was taken in this
environment — verification is build/tests + built-bundle CSS inspection.

## Fix round — frosted glass made UNMISTAKABLY visible ("I cannot see the changes or blur")

User report: viewed the site, saw **no** visible frosted-glass effect.
Lead diagnosis (verified): servers were serving new code (152
`backdrop-filter` matches in served `main.js`) — not a stale-server issue.
Root cause: the caveat above. `backdrop-filter: blur()` over a near-white,
near-featureless pale gradient blurs a smooth field to itself, so it is
visually indistinguishable from no blur. **That limitation is now fixed, not
repeated:** the page behind the glass now has saturated BigBasket colour,
defined orb edges and crisp dot texture for the blur to act on, and the
glass tokens themselves are stronger/more translucent. CSS/`styles:` only —
no TS logic, Signals cart, pack selects, AI modals (behaviour), checkout,
tracker, routes, pricing, or backend-contract changes. BigBasket identity
retained (deep green #14532d/#15803d, lime #65a30d, yellow #facc15 accent).

### Exact token changes (`frontend/src/styles.css` `:root`)

| Token | Before | After |
|---|---|---|
| `--glass-bg` | `rgba(255,255,255,.72)` | `rgba(255,255,255,.58)` |
| `--glass-bg-strong` | `rgba(255,255,255,.85)` | `rgba(255,255,255,.68)` |
| `--glass-bg-soft` | `rgba(255,255,255,.55)` | `rgba(255,255,255,.42)` |
| `--glass-bg-tint` | `rgba(240,249,235,.66)` | `rgba(190,242,153,.45)` (saturated green tint) |
| `--glass-border` | `rgba(20,83,45,.12)` | `rgba(20,83,45,.28)` |
| `--glass-border-strong` | `rgba(20,83,45,.2)` | `rgba(20,83,45,.38)` |
| `--glass-border-light` | *(new)* | `rgba(255,255,255,.75)` — bright edge for outer panels |
| `--glass-blur` | `blur(18px) saturate(1.5)` | `blur(20px) saturate(1.75)` |
| `--glass-blur-strong` | `blur(24px) saturate(1.6)` | `blur(24px) saturate(1.8)` |
| `--glass-blur-soft` | `blur(12px) saturate(1.4)` | `blur(14px) saturate(1.6)` |
| `--glass-dim` | `rgba(16,32,22,.38)` | `rgba(10,47,26,.45)` |
| shadows | ambient `.06–.18` | stronger layered shadows + `inset 0 0 0 1px rgba(255,255,255,.28–.4)` white rim (`--glass-shadow{,-lg,-sm}`) |
| ≤640px blur | `12/16/8px, 1.4/1.5/1.3` | `16/20/12px, 1.6/1.7/1.5` (still lighter on phones, no longer faint) |

Dark ink (`#1e293b`/`#14532d`) on the new tints composited over the backdrop
keeps AA contrast — verified visually in the screenshot below (hero copy,
card names/prices, ADD buttons all clearly legible).

### Backdrop added behind the glass (`styles.css` body + pseudos)

- **Body background (fixed attachment):** saturated BigBasket gradient —
  deep-green orb top-left `rgba(21,128,61,.5)`, yellow orb top-right
  `rgba(250,204,21,.6)`, lime/mint/yellow orbs mid- and bottom-page, over
  `linear-gradient(#b7df9d → #d9efc2 → #eef7dc → #e2f2c6)`; `background-color`
  `#cfe8ba` (was `#f6f9f0` near-white).
- **Crisp dot texture** (new first layers): green dots
  `rgba(20,83,45,.13) 2px` on a 30px tile + amber dots `rgba(161,98,7,.15)`
  on a 46px tile. Dots are sharp in the gaps between panels and visibly
  soften/vanish inside frosted panels — high-frequency detail is what makes
  `backdrop-filter` perceptible.
- **`body::before` / `body::after` orbs:** fixed 580px deep-green orb
  (top-left) and 540px yellow orb (top-right), `pointer-events:none`,
  `z-index:0`, colour held to 58% then transparent by 67% (defined edge,
  own `blur(4px)` only), behind content (`app.css` `:host` now
  `position:relative; z-index:1`).

### Per-surface strengthening

- **Sticky header** (`header.component.ts`): translucent
  green→white→yellow gradient (`rgba(187,247,208,.62)` → `rgba(255,255,255,.55)`
  → `rgba(254,249,195,.6)`) + `blur(24px) saturate(1.8)` + 1px
  `rgba(255,255,255,.75)` bottom edge + stronger shadow; search pill gets the
  white edge/shadow. Scrolling cards/text under it visibly blur+saturate.
- **Hero + filters** (`shop.component.ts`): hero is a mint→white→cream
  translucent gradient over `--glass-blur-strong` with white edge and
  `--glass-shadow-lg`; filter bar uses `--glass-border-light`.
- **Product cards** (`product-card.component.ts`): `--glass-border-light`
  edge; `.visual` header area now saturated mint→cream
  (`rgba(134,239,172,.62)` → `rgba(254,249,195,.55)`). Still one blur per
  card, no nested blur on small controls (perf rule kept).
- **Cart drawer** (`cart-drawer.component.ts`): backdrop
  `blur(6px) saturate(1.2)` → **`blur(16px) saturate(1.7)`**; drawer panel
  green-tinted gradient + white edge + deeper shadow; sticky head edge → white.
- **AI Recipe + Substitutes modals** (both components): backdrop
  `blur(8px) saturate(1.25)` → **`blur(18px) saturate(1.7)`**; panels tinted
  translucent gradients + `--glass-border-light` + `--glass-shadow-lg`.
- **Checkout / tracker / footer**: outer panels/strip switched to
  `--glass-border-light` so their glass edge reads over the coloured orbs.

Fallbacks kept and extended: `@supports not (backdrop-filter)` and
`prefers-reduced-transparency` still collapse every glass token to opaque
solid (now also `--glass-border-light: rgba(20,83,45,.35)` and orbs dimmed
to `opacity:.35`); `prefers-reduced-motion` untouched; `-webkit-backdrop-filter`
paired everywhere.

### Verification (this round, `frontend/`)

- **`npm.cmd run build` PASS** — exit 0; `main` 405.92 kB raw / 99.08 kB
  transfer, `styles` 4.27 kB; only the known non-failing >4 kB component-CSS
  *budget warnings* (product-card, ai-recipe-modal, checkout, cart-drawer).
- **`npm.cmd test` PASS 6/6** (1 file).
- **Built bundle reflects new values:** `dist/.../styles-*.css` contains
  `--glass-blur: blur(20px) saturate(1.75)`, `--glass-blur-strong: blur(24px)
  saturate(1.8)`, `--glass-bg-soft: rgba(255,255,255,.42)`,
  `--glass-border-light: rgba(255,255,255,.75)` and the 30px dot texture.
- **Dev server (:4200, hot-reloaded, not restarted by me):** `styles.css`
  endpoint serves `blur(24px)` + dot texture; `main.js` serves
  `blur(18px) saturate(1.7)` modal backdrops.
- **Screenshot taken** (headless Edge → dev server, 1400×1000): page is now
  vivid green/yellow; dot texture is sharp in card gaps and softened inside
  the header chips, hero, filter bar and product cards; hero/card text and
  pack-size selects remain AA-legible. (Screenshot is a temp artifact, not
  committed; values above are the reproducible evidence.)

Files changed this round (all `frontend/`, CSS/`styles:` only):
`src/styles.css`, `src/app/app.css`, `components/header`, `pages/shop`,
`components/product-card`, `components/cart-drawer`,
`components/ai-recipe-modal`, `components/substitutes-modal`,
`pages/checkout` (border token), `pages/order-tracker` (border token).
No backend/DB/logic/route changes. Supersedes limitation (1) and (3) above:
the effect is no longer subtle/pale, and a screenshot was taken. Remaining
note (unchanged, intentional): no nested `backdrop-filter` on tiny controls
inside already-frosted panels (perf).
