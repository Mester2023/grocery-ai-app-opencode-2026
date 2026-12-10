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
