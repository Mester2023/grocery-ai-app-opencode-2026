# Milestone 2 Result — Backend API & AI Layer

**Status: Completed.** All Milestone 2 endpoints implemented/verified end-to-end; Vitest + Supertest suite green (33/33); `tsc --noEmit` clean.

## Files created / modified

| File | Change |
|---|---|
| `backend/src/services/ai.service.ts` | **New.** AI Recipe-to-Cart + AI Substitutes: offline keyword/dish matcher, substitute ranking, OpenAI-compatible LLM client with structured-JSON validation and offline fallback, `VariantNotFoundError`. |
| `backend/src/routes/ai.routes.ts` | **New.** `POST /api/ai/recipe-to-cart`, `POST /api/ai/substitutes` (Zod validation → service layer only; 400 invalid body, 404 unknown variant, 500 unexpected). |
| `backend/src/config/env.ts` | Added `getLLMEnv()` → `{ apiKey?, baseUrl, model, timeoutMs }` from `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` / `LLM_TIMEOUT_MS` (read fresh per call; empty key ⇒ `undefined`). |
| `backend/src/app.ts` | **Minimal wiring only** (import + `app.use('/api/ai', aiRoutes)`). Necessary to mount the new router; no other app changes. |
| `backend/tests/ai.test.ts` | **New.** 15 Vitest/Supertest tests (14 offline + 1 LLM-unreachable fallback). Forces the offline path by deleting `LLM_API_KEY` in `beforeEach`. |

Verified, unchanged (from Milestone 1): `GET /api/products`, `POST /api/coupons/validate`, `POST /api/orders`, `GET /api/orders/:orderNumber` (`routes/{products,coupons,orders}.routes.ts`, `services/{catalog,coupon,pricing,checkout}.service.ts`). No changes under `frontend/`, `deploy/`, or `backend/src/db/`; schema/db imported as-is.

## Endpoints (all live under `http://localhost:8000`)

- `GET /health` — DB connectivity (`{status:'ok'}` / 503).
- `GET /api/products?category=&search=&organicOnly=&inStockOnly=` — nested variants per product.
- `POST /api/coupons/validate` `{code, subtotalInr}` → `{valid, code, discountInr?|error?}` (soft-invalid = 200 `valid:false`; malformed body = 400). Coupons: `BBFIRST100` FLAT 1100 (min 1500), `FRESH15` 15% capped 1150.
- `POST /api/orders` — server-side totals, coupon re-validation (400 if invalid), **atomic `db.transaction()`**: per-variant stock check → decrement → insert order+items (409 on shortage), `201` with `orderNumber` (`BB-YYYY-XXXX`, status `Confirmed`).
- `GET /api/orders/:orderNumber` — order + itemized receipt; 404 if unknown.
- `POST /api/ai/recipe-to-cart` **(new)** — see contract below.
- `POST /api/ai/substitutes` **(new)** — see contract below.

## AI contracts (for the Milestone 3 UI agent)

### `POST /api/ai/recipe-to-cart`
Request: `{ recipe: string, servings?: int 1..20 }` (`prompt`/`dish`/`query` accepted as aliases for `recipe`; servings also parsed from text like "for 2", default 4).

Response:
```json
{
  "source": "llm | offline",
  "recipe": "Masala Dosa & Sambar for 4",
  "servings": 4,
  "items": [{ "variantId": 1, "productId": 1, "productName": "Potato", "brand": "Nandini",
              "packSize": "1 kg", "sku": "SKU-0009", "quantity": 2, "unitPriceInr": 80,
              "mrpInr": 60, "stockQuantity": 35, "reason": "Masala dosa needs a spiced potato filling." }],
  "unmatchedIngredients": [],
  "totalInr": 1234
}
```
Only **in-stock** variants are returned (cheapest in-stock pack per product); quantities scale with servings; `totalInr` = Σ quantity × unitPriceInr. No-match is `200` with empty `items` (not an error).

### `POST /api/ai/substitutes`
Request: `{ variantId: int }` (the out-of-stock variant). Response includes the original variant's `productName/packSize/sku/sellingPriceInr/stockQuantity/categoryName/categorySlug` plus `substitutes`: **up to 3 in-stock alternatives**, best first, each `{variantId, productId, productName, brand, packSize, sku, mrpInr, sellingPriceInr, stockQuantity, categoryName, categorySlug, reason, sameProduct}`. Ranking: same product (other pack) ≫ same category + similar price tier (0.5×–1.5×) > price proximity. Unknown `variantId` → 404. E.g. Banana 5 kg (OOS) → Banana 1 kg first; Cashews 500 g (OOS) → Cashews 250 g first.

### LLM behaviour
When `LLM_API_KEY` is non-empty, both endpoints call an OpenAI-compatible `POST {LLM_BASE_URL}/chat/completions` (defaults: base `https://api.openai.com/v1`, model `gpt-4o-mini`, timeout 10 s) with the in-stock catalog / ranked candidates in the prompt, requiring strict JSON output. The response is Zod-validated and **re-checked server-side** (known variantId, in stock, quantities capped at stock, deduped, ≤3 substitutes). Any failure (no key, network/timeout, non-2xx, bad JSON, empty result) silently falls back to the deterministic offline algorithm with `source:"offline"` — the endpoints never 500 because of the LLM. Root `.env` currently has `LLM_API_KEY` empty, so offline is the active path.

Offline matcher: whole-dish expansions (masala dosa, sambar, dal tadka/fry, aloo paratha, plain dosa) → ingredient keyword rules (incl. Hindi synonyms: aloo, haldi, dahi, kaju, badam…) → generic product-name token match. Ingredients with no catalog product (e.g. paneer) surface in `unmatchedIngredients`.

## Delivery-fee rule — decision flag for lead

Preserved the Milestone 1 rule from `backend/src/services/pricing.service.ts`: **fee Rs.10 when `(subtotalInr − discountInr) >= 1499`, else Rs.130** (`FREE_DELIVERY_THRESHOLD_INR = 1499`). This matches `.docs/_SPEC.md` FR-2/FR-4 and the verified M1 tests. Note `_PLAN.md` M2 / `_AGENT.md` mention "Rs.499" — if Rs.499 is actually intended, flip that one constant and adjust `backend/tests/orders.test.ts` (the coupon case: 1710−1100=610 currently expects fee 130). Not changed here to avoid silently breaking the M1-verified contract.

## Verification

- Baseline before changes: `vitest run` 4 files / 18 tests pass; `tsc --noEmit` clean.
- After changes: **`npm.cmd test` in `backend/` → 5 test files, 33 tests, all passing** (18 pre-existing + 15 new AI tests); **`tsc --noEmit` clean (exit 0)**.
- Plain `npm test` is blocked by the PowerShell execution policy (`npm.ps1` cannot be loaded), so the suite was run via `npm.cmd test` and directly via `node node_modules/vitest/vitest.mjs run` / `node node_modules/typescript/bin/tsc --noEmit` from `backend/`, per task instructions. Same binaries/scripts as `package.json`.
- Tests seed the local `file:./test.db` (`NODE_ENV=test`) via the existing idempotent seed — no Turso writes during tests.

## Issues / notes

- `backend/src/app.ts` sits outside the files I was scoped to, but mounting `/api/ai` there was required for the endpoints to be reachable; change is 2 lines and flagged above.
- `.docs/_PLAN.md` M2 checkboxes left untouched (lead marks them; result-file-only docs scope, as in M1).
- Nothing committed (repo still untracked, branch `feat/milestone-1-backend-core`).
- Frontend (`frontend/`) and deploy (`deploy/`) were not modified.
