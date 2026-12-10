import { z } from 'zod';
import { getProducts, type ProductWithVariants } from './catalog.service';
import { getLLMEnv } from '../config/env';

/**
 * AI Recipe-to-Cart & AI Substitutes service.
 *
 * Both features try an OpenAI-compatible chat-completions LLM first (only when
 * LLM_API_KEY is set) and always fall back to a deterministic, catalog-driven
 * offline algorithm when the key is unset, the request fails/times out, or the
 * model returns unusable structured JSON. The offline path needs no network and
 * is fully covered by the Vitest suite.
 */

export type AISource = 'llm' | 'offline';

export class VariantNotFoundError extends Error {
  readonly variantId: number;
  constructor(variantId: number) {
    super(`Variant not found: ${variantId}`);
    this.name = 'VariantNotFoundError';
    this.variantId = variantId;
  }
}

export interface RecipeCartItem {
  variantId: number;
  productId: number;
  productName: string;
  brand: string;
  packSize: string;
  sku: string;
  quantity: number;
  unitPriceInr: number;
  mrpInr: number;
  stockQuantity: number;
  reason: string;
}

export interface RecipeToCartResult {
  source: AISource;
  recipe: string;
  servings: number;
  items: RecipeCartItem[];
  unmatchedIngredients: string[];
  totalInr: number;
  notes?: string;
}

export interface SubstituteItem {
  variantId: number;
  productId: number;
  productName: string;
  brand: string;
  packSize: string;
  sku: string;
  mrpInr: number;
  sellingPriceInr: number;
  stockQuantity: number;
  categoryName: string;
  categorySlug: string;
  reason: string;
  sameProduct: boolean;
}

export interface SubstitutesResult {
  source: AISource;
  variantId: number;
  productName: string;
  packSize: string;
  sku: string;
  sellingPriceInr: number;
  stockQuantity: number;
  categoryName: string;
  categorySlug: string;
  substitutes: SubstituteItem[];
  notes?: string;
}

interface CatalogVariant {
  variantId: number;
  productId: number;
  productName: string;
  brand: string;
  dietaryType: string;
  isOrganic: number;
  categoryName: string;
  categorySlug: string;
  packSize: string;
  sku: string;
  mrpInr: number;
  sellingPriceInr: number;
  stockQuantity: number;
}

function flattenCatalog(products: ProductWithVariants[]): CatalogVariant[] {
  const out: CatalogVariant[] = [];
  for (const p of products) {
    for (const v of p.variants) {
      out.push({
        variantId: v.id,
        productId: p.id,
        productName: p.name,
        brand: p.brand,
        dietaryType: p.dietaryType,
        isOrganic: p.isOrganic,
        categoryName: p.categoryName,
        categorySlug: p.categorySlug,
        packSize: v.packSize,
        sku: v.sku,
        mrpInr: v.mrpInr,
        sellingPriceInr: v.sellingPriceInr,
        stockQuantity: v.stockQuantity,
      });
    }
  }
  return out;
}

/** Cheapest in-stock variant of a product (deterministic: price, then id). */
function cheapestInStockVariant(catalog: CatalogVariant[], productId: number): CatalogVariant | undefined {
  return catalog
    .filter((v) => v.productId === productId && v.stockQuantity > 0)
    .sort((a, b) => a.sellingPriceInr - b.sellingPriceInr || a.variantId - b.variantId)[0];
}

function findProductId(catalog: CatalogVariant[], productName: string): number | undefined {
  return catalog.find((v) => v.productName === productName)?.productId;
}

function toRecipeItem(v: CatalogVariant, quantity: number, reason: string): RecipeCartItem {
  return {
    variantId: v.variantId,
    productId: v.productId,
    productName: v.productName,
    brand: v.brand,
    packSize: v.packSize,
    sku: v.sku,
    quantity,
    unitPriceInr: v.sellingPriceInr,
    mrpInr: v.mrpInr,
    stockQuantity: v.stockQuantity,
    reason,
  };
}

function toSubstituteItem(v: CatalogVariant, original: CatalogVariant, reason?: string): SubstituteItem {
  const sameProduct = v.productId === original.productId;
  return {
    variantId: v.variantId,
    productId: v.productId,
    productName: v.productName,
    brand: v.brand,
    packSize: v.packSize,
    sku: v.sku,
    mrpInr: v.mrpInr,
    sellingPriceInr: v.sellingPriceInr,
    stockQuantity: v.stockQuantity,
    categoryName: v.categoryName,
    categorySlug: v.categorySlug,
    reason: reason ?? buildSubstituteReason(v, original),
    sameProduct,
  };
}

// ---------------------------------------------------------------------------
// Offline recipe matching
// ---------------------------------------------------------------------------

const DEFAULT_SERVINGS = 4;

/** Quantities are expressed for DEFAULT_SERVINGS, then scaled (min 1 pack). */
function scaleQuantity(baseQuantity: number, servings: number): number {
  return Math.max(1, Math.round(baseQuantity * (servings / DEFAULT_SERVINGS)));
}

export function resolveServings(recipe: string, requested?: number): number {
  if (requested !== undefined) return Math.min(20, Math.max(1, Math.round(requested)));
  const m = recipe.match(/\b(?:for|serves?)\s+(\d{1,2})\b/i);
  if (m) return Math.min(20, Math.max(1, parseInt(m[1], 10)));
  return DEFAULT_SERVINGS;
}

interface IngredientRule {
  keywords: string[];
  productName: string;
  baseQuantity: number;
  reason: string;
}

const INGREDIENT_RULES: IngredientRule[] = [
  { keywords: ['potato', 'aloo'], productName: 'Potato', baseQuantity: 2, reason: 'Potatoes are the base for the filling / sabzi.' },
  { keywords: ['onion', 'pyaaz'], productName: 'Onion', baseQuantity: 1, reason: 'Onion adds the savoury base.' },
  { keywords: ['tomato', 'tamatar'], productName: 'Tomato', baseQuantity: 2, reason: 'Tomatoes add tang and body to the gravy / sambar.' },
  { keywords: ['spinach', 'palak'], productName: 'Spinach', baseQuantity: 2, reason: 'Spinach is the main leafy vegetable here.' },
  { keywords: ['banana', 'kela'], productName: 'Banana', baseQuantity: 1, reason: 'Bananas were mentioned in your recipe.' },
  { keywords: ['mango', 'aam'], productName: 'Alphonso Mangoes', baseQuantity: 1, reason: 'Mangoes were mentioned in your recipe.' },
  { keywords: ['milk', 'doodh'], productName: 'Whole Milk 1L', baseQuantity: 1, reason: 'Milk was mentioned in your recipe.' },
  { keywords: ['curd', 'yoghurt', 'yogurt', 'dahi'], productName: 'Curd', baseQuantity: 1, reason: 'Curd / dahi was mentioned in your recipe.' },
  { keywords: ['bread'], productName: 'Bread Loaf', baseQuantity: 1, reason: 'Bread was mentioned in your recipe.' },
  { keywords: ['butter', 'makhan'], productName: 'Butter 250g', baseQuantity: 1, reason: 'Butter was mentioned in your recipe.' },
  { keywords: ['rice', 'chawal'], productName: 'Basmati Rice 5kg', baseQuantity: 1, reason: 'Rice forms the base of this dish.' },
  { keywords: ['atta', 'wheat flour'], productName: 'Atta 5kg', baseQuantity: 1, reason: 'Atta is needed for the dough / roti.' },
  { keywords: ['toor dal', 'toor', 'dal', 'lentils', 'lentil'], productName: 'Toor Dal 1kg', baseQuantity: 1, reason: 'Dal / lentils are the protein base.' },
  { keywords: ['besan', 'gram flour', 'chickpea flour'], productName: 'Besan 1kg', baseQuantity: 1, reason: 'Besan (gram flour) was mentioned.' },
  { keywords: ['turmeric', 'haldi'], productName: 'Turmeric Powder 100g', baseQuantity: 1, reason: 'Turmeric (haldi) gives colour and flavour.' },
  { keywords: ['red chilli powder', 'chilli powder', 'chili powder', 'red chilli', 'mirchi'], productName: 'Red Chilli Powder 100g', baseQuantity: 1, reason: 'Chilli powder adds the heat.' },
  { keywords: ['mustard oil', 'oil'], productName: 'Mustard Oil 500ml', baseQuantity: 1, reason: 'Oil is needed for cooking / tadka.' },
  { keywords: ['cashews', 'cashew', 'kaju'], productName: 'Cashews 250g', baseQuantity: 1, reason: 'Cashews were mentioned in your recipe.' },
  { keywords: ['almonds', 'almond', 'badam'], productName: 'Almonds 500g', baseQuantity: 1, reason: 'Almonds were mentioned in your recipe.' },
  { keywords: ['chips'], productName: 'Potato Chips 50g', baseQuantity: 1, reason: 'Chips were mentioned in your recipe.' },
  { keywords: ['biscuits', 'biscuit', 'crackers', 'cracker'], productName: 'Biscuits 200g', baseQuantity: 1, reason: 'Biscuits were mentioned in your recipe.' },
  { keywords: ['chocolate'], productName: 'Chocolate 70g', baseQuantity: 1, reason: 'Chocolate was mentioned in your recipe.' },
  { keywords: ['namak puri', 'puffed rice', 'murmura'], productName: 'Namak Puri 400g', baseQuantity: 1, reason: 'Puffed rice / namak puri was mentioned.' },
  { keywords: ['orange juice'], productName: 'Orange Juice 1L', baseQuantity: 1, reason: 'Orange juice was mentioned in your recipe.' },
  { keywords: ['coffee'], productName: 'Coffee Powder 250g', baseQuantity: 1, reason: 'Coffee was mentioned in your recipe.' },
];

/** Whole-dish expansions (pillars of a few classic Indian dishes in this catalog). */
const DISH_RULES: { keywords: string[]; items: { productName: string; baseQuantity: number; reason: string }[] }[] = [
  {
    keywords: ['masala dosa'],
    items: [
      { productName: 'Potato', baseQuantity: 2, reason: 'Masala dosa needs a spiced potato filling.' },
      { productName: 'Onion', baseQuantity: 1, reason: 'Onion goes into the masala dosa filling.' },
      { productName: 'Basmati Rice 5kg', baseQuantity: 1, reason: 'Dosa batter starts from rice.' },
    ],
  },
  {
    keywords: ['sambar'],
    items: [
      { productName: 'Toor Dal 1kg', baseQuantity: 1, reason: 'Sambar is built on toor dal.' },
      { productName: 'Tomato', baseQuantity: 1, reason: 'Tomato gives sambar its tang.' },
      { productName: 'Onion', baseQuantity: 1, reason: 'Onion is part of the sambar base.' },
      { productName: 'Turmeric Powder 100g', baseQuantity: 1, reason: 'A pinch of haldi flavours the sambar.' },
    ],
  },
  {
    keywords: ['dal tadka', 'dal fry'],
    items: [
      { productName: 'Toor Dal 1kg', baseQuantity: 2, reason: 'Dal tadka needs plenty of dal.' },
      { productName: 'Turmeric Powder 100g', baseQuantity: 1, reason: 'Haldi seasons the dal.' },
      { productName: 'Red Chilli Powder 100g', baseQuantity: 1, reason: 'Red chilli goes into the tadka.' },
      { productName: 'Mustard Oil 500ml', baseQuantity: 1, reason: 'Oil is used for the tadka.' },
    ],
  },
  {
    keywords: ['aloo paratha'],
    items: [
      { productName: 'Potato', baseQuantity: 2, reason: 'Aloo paratha is stuffed with spiced potato.' },
      { productName: 'Atta 5kg', baseQuantity: 1, reason: 'Atta makes the paratha dough.' },
      { productName: 'Butter 250g', baseQuantity: 1, reason: 'Butter is served / cooked with parathas.' },
    ],
  },
];

const STOPWORDS = new Set([
  'for', 'with', 'and', 'the', 'recipe', 'dish', 'make', 'cook', 'cooking', 'using',
  'please', 'add', 'some', 'of', 'a', 'an', 'to', 'in', 'on', 'serves', 'serve',
]);

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z]+/g) ?? [];
}

interface OfflineMatch {
  items: RecipeCartItem[];
  unmatchedIngredients: string[];
}

/**
 * Deterministic offline matcher: dish expansions first, then ingredient rules,
 * then a generic product-name token match for anything left unexplained.
 * Only in-stock variants are ever returned.
 */
export function matchRecipeOffline(recipe: string, servings: number, catalog: CatalogVariant[]): OfflineMatch {
  const lower = ` ${recipe.toLowerCase()} `;
  const byProduct = new Map<number, RecipeCartItem>();
  const unmatched: string[] = [];
  const claimedTokens = new Set<string>();

  const addItem = (productName: string, baseQuantity: number, reason: string) => {
    const productId = findProductId(catalog, productName);
    if (productId === undefined) {
      if (!unmatched.includes(productName)) unmatched.push(productName);
      return;
    }
    const variant = cheapestInStockVariant(catalog, productId);
    if (!variant) {
      if (!unmatched.includes(productName)) unmatched.push(productName);
      return;
    }
    const quantity = scaleQuantity(baseQuantity, servings);
    const existing = byProduct.get(productId);
    if (existing) {
      existing.quantity = Math.max(existing.quantity, quantity);
      if (!existing.reason.includes(reason)) existing.reason = `${existing.reason} ${reason}`;
    } else {
      byProduct.set(productId, toRecipeItem(variant, quantity, reason));
    }
  };

  // 1) Dish-level expansions
  let matchedMasalaDosa = false;
  for (const rule of DISH_RULES) {
    if (rule.keywords.includes('masala dosa') && lower.includes('masala dosa')) matchedMasalaDosa = true;
    if (rule.keywords.some((k) => lower.includes(k))) {
      for (const item of rule.items) addItem(item.productName, item.baseQuantity, item.reason);
      for (const k of rule.keywords) for (const t of tokenize(k)) claimedTokens.add(t);
    }
  }
  // Plain "dosa" (without the masala filling) still needs batter rice.
  if (!matchedMasalaDosa && /\bdosa\b/.test(recipe.toLowerCase())) {
    addItem('Basmati Rice 5kg', 1, 'Dosa batter starts from rice.');
    claimedTokens.add('dosa');
  }

  // 2) Ingredient keyword rules
  for (const rule of INGREDIENT_RULES) {
    const hit = rule.keywords.find((k) => lower.includes(k));
    if (hit) {
      addItem(rule.productName, rule.baseQuantity, rule.reason);
      for (const t of tokenize(hit)) claimedTokens.add(t);
    }
  }

  // 3) Generic product-name token match for unexplained words
  const recipeTokens = tokenize(recipe);
  const productNameTokens = new Map<number, string[]>();
  for (const v of catalog) {
    if (!productNameTokens.has(v.productId)) {
      productNameTokens.set(
        v.productId,
        tokenize(v.productName).filter((t) => t.length >= 3 && !/^\d+$/.test(t)),
      );
    }
  }
  for (const token of recipeTokens) {
    if (claimedTokens.has(token) || STOPWORDS.has(token) || token.length < 3) continue;
    for (const [productId, nameTokens] of productNameTokens) {
      if (byProduct.has(productId)) continue;
      if (nameTokens.includes(token)) {
        const variant = cheapestInStockVariant(catalog, productId);
        if (variant) {
          byProduct.set(
            productId,
            toRecipeItem(
              variant,
              scaleQuantity(1, servings),
              `"${variant.productName}" matches "${token}" in your recipe.`,
            ),
          );
          claimedTokens.add(token);
        }
        break;
      }
    }
  }

  const items = [...byProduct.values()].sort((a, b) => a.variantId - b.variantId);

  if (items.length === 0) {
    const seen = new Set<string>();
    for (const t of recipeTokens) {
      if (!STOPWORDS.has(t) && t.length >= 3 && !seen.has(t)) {
        seen.add(t);
        unmatched.push(t);
      }
    }
  }

  return { items, unmatchedIngredients: unmatched };
}

// ---------------------------------------------------------------------------
// Substitutes ranking (offline core, also used to shortlist LLM candidates)
// ---------------------------------------------------------------------------

function priceProximityScore(originalPrice: number, candidatePrice: number): number {
  if (originalPrice <= 0 || candidatePrice <= 0) return 0;
  const diff = Math.abs(Math.log(candidatePrice / originalPrice));
  return Math.max(0, 100 - diff * 100);
}

export function buildSubstituteReason(candidate: CatalogVariant, original: CatalogVariant): string {
  if (candidate.productId === original.productId) {
    return `Same product (${original.productName}) in a ${candidate.packSize} pack, in stock.`;
  }
  const sameCategory = candidate.categorySlug !== '' && candidate.categorySlug === original.categorySlug;
  const similarPrice =
    candidate.sellingPriceInr >= original.sellingPriceInr * 0.5 &&
    candidate.sellingPriceInr <= original.sellingPriceInr * 1.5;
  if (sameCategory && similarPrice) {
    return `In stock in the same category (${candidate.categoryName}) at a similar price (Rs.${candidate.sellingPriceInr} vs Rs.${original.sellingPriceInr}).`;
  }
  if (sameCategory) {
    return `In stock in the same category (${candidate.categoryName}).`;
  }
  return `In-stock alternative at Rs.${candidate.sellingPriceInr}.`;
}

/** Rank in-stock alternatives (score desc, price-proximity asc, price asc, id asc). */
export function rankSubstitutes(original: CatalogVariant, catalog: CatalogVariant[]): CatalogVariant[] {
  const candidates = catalog.filter((v) => v.variantId !== original.variantId && v.stockQuantity > 0);
  const scored = candidates.map((candidate) => {
    let score = 0;
    if (candidate.productId === original.productId) score += 1000;
    if (original.categorySlug !== '' && candidate.categorySlug === original.categorySlug) score += 300;
    if (candidate.dietaryType === original.dietaryType) score += 20;
    if (
      candidate.sellingPriceInr >= original.sellingPriceInr * 0.5 &&
      candidate.sellingPriceInr <= original.sellingPriceInr * 1.5
    ) {
      score += 50;
    }
    score += priceProximityScore(original.sellingPriceInr, candidate.sellingPriceInr);
    score += Math.min(candidate.stockQuantity, 20) * 0.1;
    const priceDiff =
      original.sellingPriceInr > 0 && candidate.sellingPriceInr > 0
        ? Math.abs(Math.log(candidate.sellingPriceInr / original.sellingPriceInr))
        : Number.MAX_SAFE_INTEGER;
    return { candidate, score, priceDiff };
  });
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.priceDiff - b.priceDiff ||
      a.candidate.sellingPriceInr - b.candidate.sellingPriceInr ||
      a.candidate.variantId - b.candidate.variantId,
  );
  return scored.map((s) => s.candidate);
}

// ---------------------------------------------------------------------------
// LLM integration (OpenAI-compatible chat completions, structured JSON out)
// ---------------------------------------------------------------------------

async function callLLM(systemPrompt: string, userPrompt: string): Promise<string | null> {
  const { apiKey, baseUrl, model, timeoutMs } = getLLMEnv();
  if (!apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim() ? content : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Extract the first JSON object from LLM text (tolerates code fences / prose). */
export function parseJsonObject(text: string): unknown | null {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

const llmRecipeSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.number().int(),
        quantity: z.number().int().min(1).max(99),
        reason: z.string().optional(),
      }),
    )
    .max(25),
  notes: z.string().optional(),
});

const llmSubstitutesSchema = z.object({
  substitutes: z
    .array(
      z.object({
        variantId: z.number().int(),
        reason: z.string().optional(),
      }),
    )
    .max(10),
});

function catalogLines(variants: CatalogVariant[]): string {
  return variants
    .map(
      (v) =>
        `- variantId=${v.variantId} product="${v.productName}" brand="${v.brand}" packSize="${v.packSize}" sku="${v.sku}" priceInr=${v.sellingPriceInr} stock=${v.stockQuantity}`,
    )
    .join('\n');
}

async function recipeViaLLM(
  recipe: string,
  servings: number,
  catalog: CatalogVariant[],
): Promise<RecipeToCartResult | null> {
  const inStock = catalog.filter((v) => v.stockQuantity > 0);
  const system =
    'You are a grocery assistant for an Indian supermarket. Return ONLY valid JSON (no markdown, no prose) ' +
    'matching {"items":[{"variantId":number,"quantity":number,"reason":string}],"notes":string}. ' +
    'Use only variantIds from the catalog provided. quantity is the number of packs needed. ' +
    'Pick reasoning in one short sentence per item.';
  const user = `Recipe request: "${recipe}" (servings: ${servings})\n\nIn-stock catalog:\n${catalogLines(inStock)}`;
  const text = await callLLM(system, user);
  if (!text) return null;
  const parsed = llmRecipeSchema.safeParse(parseJsonObject(text));
  if (!parsed.success) return null;

  const byVariant = new Map(catalog.map((v) => [v.variantId, v]));
  const aggregated = new Map<number, RecipeCartItem>();
  const unmatched: string[] = [];
  for (const item of parsed.data.items) {
    const variant = byVariant.get(item.variantId);
    if (!variant) continue;
    if (variant.stockQuantity <= 0) {
      if (!unmatched.includes(variant.productName)) unmatched.push(variant.productName);
      continue;
    }
    const quantity = Math.min(item.quantity, variant.stockQuantity);
    const existing = aggregated.get(item.variantId);
    if (existing) {
      existing.quantity = Math.min(existing.quantity + quantity, variant.stockQuantity);
    } else {
      aggregated.set(
        item.variantId,
        toRecipeItem(variant, quantity, item.reason?.trim() || 'Suggested by AI for your recipe.'),
      );
    }
  }
  const items = [...aggregated.values()];
  if (items.length === 0) return null;
  const totalInr = items.reduce((sum, i) => sum + i.quantity * i.unitPriceInr, 0);
  return {
    source: 'llm',
    recipe,
    servings,
    items,
    unmatchedIngredients: unmatched,
    totalInr,
    ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
  };
}

async function substitutesViaLLM(
  original: CatalogVariant,
  candidates: CatalogVariant[],
  catalog: CatalogVariant[],
): Promise<SubstitutesResult | null> {
  const system =
    'You are a grocery assistant for an Indian supermarket. Return ONLY valid JSON (no markdown, no prose) ' +
    'matching {"substitutes":[{"variantId":number,"reason":string}]}. ' +
    'Pick up to 3 substitutes from the candidate list, best first. Use only candidate variantIds.';
  const user =
    `Out-of-stock / original item: variantId=${original.variantId} product="${original.productName}" ` +
    `packSize="${original.packSize}" priceInr=${original.sellingPriceInr} category="${original.categoryName}"\n\n` +
    `In-stock candidates:\n${catalogLines(candidates)}`;
  const text = await callLLM(system, user);
  if (!text) return null;
  const parsed = llmSubstitutesSchema.safeParse(parseJsonObject(text));
  if (!parsed.success) return null;

  const byVariant = new Map(catalog.map((v) => [v.variantId, v]));
  const seen = new Set<number>();
  const substitutes: SubstituteItem[] = [];
  for (const entry of parsed.data.substitutes) {
    if (entry.variantId === original.variantId || seen.has(entry.variantId)) continue;
    const variant = byVariant.get(entry.variantId);
    if (!variant || variant.stockQuantity <= 0) continue;
    seen.add(entry.variantId);
    substitutes.push(toSubstituteItem(variant, original, entry.reason?.trim() || undefined));
    if (substitutes.length >= 3) break;
  }
  if (substitutes.length === 0) return null;
  return {
    source: 'llm',
    variantId: original.variantId,
    productName: original.productName,
    packSize: original.packSize,
    sku: original.sku,
    sellingPriceInr: original.sellingPriceInr,
    stockQuantity: original.stockQuantity,
    categoryName: original.categoryName,
    categorySlug: original.categorySlug,
    substitutes,
  };
}

// ---------------------------------------------------------------------------
// Public API (called by routes)
// ---------------------------------------------------------------------------

export async function recipeToCart(input: { recipe: string; servings?: number }): Promise<RecipeToCartResult> {
  const recipe = input.recipe.trim();
  const servings = resolveServings(recipe, input.servings);
  const catalog = flattenCatalog(await getProducts({}));

  if (getLLMEnv().apiKey) {
    try {
      const viaLLM = await recipeViaLLM(recipe, servings, catalog);
      if (viaLLM) return viaLLM;
    } catch (err) {
      console.error('AI recipe-to-cart: LLM path failed, using offline fallback', err);
    }
  }

  const { items, unmatchedIngredients } = matchRecipeOffline(recipe, servings, catalog);
  const totalInr = items.reduce((sum, i) => sum + i.quantity * i.unitPriceInr, 0);
  return {
    source: 'offline',
    recipe,
    servings,
    items,
    unmatchedIngredients,
    totalInr,
  };
}

export async function getSubstitutes(variantId: number): Promise<SubstitutesResult> {
  const catalog = flattenCatalog(await getProducts({}));
  const original = catalog.find((v) => v.variantId === variantId);
  if (!original) throw new VariantNotFoundError(variantId);

  const ranked = rankSubstitutes(original, catalog);

  if (getLLMEnv().apiKey) {
    try {
      const viaLLM = await substitutesViaLLM(original, ranked.slice(0, 10), catalog);
      if (viaLLM) return viaLLM;
    } catch (err) {
      console.error('AI substitutes: LLM path failed, using offline fallback', err);
    }
  }

  return {
    source: 'offline',
    variantId: original.variantId,
    productName: original.productName,
    packSize: original.packSize,
    sku: original.sku,
    sellingPriceInr: original.sellingPriceInr,
    stockQuantity: original.stockQuantity,
    categoryName: original.categoryName,
    categorySlug: original.categorySlug,
    substitutes: ranked.slice(0, 3).map((v) => toSubstituteItem(v, original)),
  };
}
