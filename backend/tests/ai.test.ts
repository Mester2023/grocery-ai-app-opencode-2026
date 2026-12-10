import { afterEach, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { seed } from '../src/db/seed';
import { getProducts } from '../src/services/catalog.service';

beforeAll(async () => {
  await seed();
});

beforeEach(() => {
  // Force the deterministic offline path regardless of any locally set key.
  delete process.env.LLM_API_KEY;
});

afterEach(() => {
  delete process.env.LLM_API_KEY;
  delete process.env.LLM_BASE_URL;
  delete process.env.LLM_TIMEOUT_MS;
});

async function findVariant(productName: string, packSize: string) {
  const products = await getProducts({});
  for (const p of products) {
    if (p.name === productName) {
      const v = p.variants.find((v) => v.packSize === packSize);
      if (v) return v;
    }
  }
  throw new Error(`Variant not found: ${productName} / ${packSize}`);
}

describe('POST /api/ai/recipe-to-cart (offline fallback)', () => {
  it('maps "Masala Dosa & Sambar for 4" to in-stock variantIds with quantities and reasons', async () => {
    const res = await request(app)
      .post('/api/ai/recipe-to-cart')
      .send({ recipe: 'Masala Dosa & Sambar for 4', servings: 4 });

    expect(res.status).toBe(200);
    expect(res.body.source).toBe('offline');
    expect(res.body.recipe).toContain('Masala Dosa');
    expect(res.body.servings).toBe(4);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeGreaterThanOrEqual(4);

    const names = res.body.items.map((i: any) => i.productName);
    expect(names).toContain('Potato');
    expect(names).toContain('Toor Dal 1kg');
    expect(names).toContain('Tomato');
    expect(names).toContain('Onion');

    const variantIds = res.body.items.map((i: any) => i.variantId);
    expect(new Set(variantIds).size).toBe(variantIds.length);

    let expectedTotal = 0;
    for (const item of res.body.items) {
      expect(item.variantId).toBeTypeOf('number');
      expect(item.quantity).toBeGreaterThanOrEqual(1);
      expect(item.stockQuantity).toBeGreaterThan(0);
      expect(item.reason).toBeTruthy();
      expect(item.unitPriceInr).toBeGreaterThan(0);
      expectedTotal += item.quantity * item.unitPriceInr;
    }
    expect(res.body.totalInr).toBe(expectedTotal);
    expect(res.body.totalInr).toBeGreaterThan(0);
  });

  it('matches a plain ingredient list', async () => {
    const res = await request(app)
      .post('/api/ai/recipe-to-cart')
      .send({ recipe: 'tomato onion spinach', servings: 2 });

    expect(res.status).toBe(200);
    expect(res.body.source).toBe('offline');
    const names = res.body.items.map((i: any) => i.productName);
    expect(names).toContain('Tomato');
    expect(names).toContain('Onion');
    expect(names).toContain('Spinach');
  });

  it('scales quantities with servings', async () => {
    const small = await request(app)
      .post('/api/ai/recipe-to-cart')
      .send({ recipe: 'Tomato', servings: 2 });
    const large = await request(app)
      .post('/api/ai/recipe-to-cart')
      .send({ recipe: 'Tomato', servings: 8 });

    expect(small.status).toBe(200);
    expect(large.status).toBe(200);
    const smallQty = small.body.items.find((i: any) => i.productName === 'Tomato')?.quantity;
    const largeQty = large.body.items.find((i: any) => i.productName === 'Tomato')?.quantity;
    expect(smallQty).toBeGreaterThanOrEqual(1);
    expect(largeQty).toBeGreaterThan(smallQty);
  });

  it('parses servings from the recipe text when servings is omitted', async () => {
    const res = await request(app)
      .post('/api/ai/recipe-to-cart')
      .send({ recipe: 'Tomato soup for 2' });

    expect(res.status).toBe(200);
    expect(res.body.servings).toBe(2);
  });

  it('accepts the prompt alias', async () => {
    const res = await request(app).post('/api/ai/recipe-to-cart').send({ prompt: 'banana smoothie' });

    expect(res.status).toBe(200);
    const names = res.body.items.map((i: any) => i.productName);
    expect(names).toContain('Banana');
  });

  it('returns an empty cart (not an error) when nothing matches', async () => {
    const res = await request(app)
      .post('/api/ai/recipe-to-cart')
      .send({ recipe: 'xyzzy unicorn stew' });

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.totalInr).toBe(0);
    expect(res.body.unmatchedIngredients).toContain('xyzzy');
  });

  it('rejects requests without a recipe', async () => {
    const res = await request(app).post('/api/ai/recipe-to-cart').send({ servings: 4 });
    expect(res.status).toBe(400);
  });

  it('rejects an out-of-range servings value', async () => {
    const res = await request(app)
      .post('/api/ai/recipe-to-cart')
      .send({ recipe: 'Tomato', servings: 0 });
    expect(res.status).toBe(400);
  });

  it('falls back to offline when the configured LLM endpoint is unreachable', async () => {
    process.env.LLM_API_KEY = 'test-key';
    process.env.LLM_BASE_URL = 'http://127.0.0.1:9/v1';
    process.env.LLM_TIMEOUT_MS = '2000';

    const res = await request(app)
      .post('/api/ai/recipe-to-cart')
      .send({ recipe: 'Tomato onion', servings: 4 });

    expect(res.status).toBe(200);
    expect(res.body.source).toBe('offline');
    const names = res.body.items.map((i: any) => i.productName);
    expect(names).toContain('Tomato');
    expect(names).toContain('Onion');
  });
});

describe('POST /api/ai/substitutes (offline fallback)', () => {
  it('suggests the same product in another pack for out-of-stock Banana 5 kg', async () => {
    const banana5kg = await findVariant('Banana', '5 kg');
    expect(banana5kg.stockQuantity).toBe(0);

    const res = await request(app).post('/api/ai/substitutes').send({ variantId: banana5kg.id });

    expect(res.status).toBe(200);
    expect(res.body.source).toBe('offline');
    expect(res.body.variantId).toBe(banana5kg.id);
    expect(res.body.productName).toBe('Banana');
    expect(res.body.stockQuantity).toBe(0);
    expect(res.body.substitutes.length).toBeGreaterThanOrEqual(1);
    expect(res.body.substitutes.length).toBeLessThanOrEqual(3);

    const first = res.body.substitutes[0];
    expect(first.productName).toBe('Banana');
    expect(first.packSize).toBe('1 kg');
    expect(first.sameProduct).toBe(true);
    expect(first.reason).toBeTruthy();

    for (const sub of res.body.substitutes) {
      expect(sub.variantId).not.toBe(banana5kg.id);
      expect(sub.stockQuantity).toBeGreaterThan(0);
      expect(sub.reason).toBeTruthy();
    }
  });

  it('suggests Cashews 250 g for out-of-stock Cashews 500 g', async () => {
    const cashews500 = await findVariant('Cashews 250g', '500 g');
    expect(cashews500.stockQuantity).toBe(0);

    const res = await request(app).post('/api/ai/substitutes').send({ variantId: cashews500.id });

    expect(res.status).toBe(200);
    expect(res.body.substitutes.length).toBeGreaterThanOrEqual(1);
    expect(res.body.substitutes[0].productName).toBe('Cashews 250g');
    expect(res.body.substitutes[0].packSize).toBe('250 g');
    expect(res.body.substitutes[0].stockQuantity).toBeGreaterThan(0);
  });

  it('suggests Potato 1 kg for out-of-stock Potato 5 kg', async () => {
    const potato5kg = await findVariant('Potato', '5 kg');
    expect(potato5kg.stockQuantity).toBe(0);

    const res = await request(app).post('/api/ai/substitutes').send({ variantId: potato5kg.id });

    expect(res.status).toBe(200);
    expect(res.body.substitutes[0].productName).toBe('Potato');
    expect(res.body.substitutes[0].packSize).toBe('1 kg');
  });

  it('never suggests the original variant itself', async () => {
    const banana1kg = await findVariant('Banana', '1 kg');

    const res = await request(app).post('/api/ai/substitutes').send({ variantId: banana1kg.id });

    expect(res.status).toBe(200);
    expect(res.body.substitutes.length).toBeLessThanOrEqual(3);
    for (const sub of res.body.substitutes) {
      expect(sub.variantId).not.toBe(banana1kg.id);
      expect(sub.stockQuantity).toBeGreaterThan(0);
    }
  });

  it('returns 404 for an unknown variantId', async () => {
    const res = await request(app).post('/api/ai/substitutes').send({ variantId: 999999 });
    expect(res.status).toBe(404);
  });

  it('rejects a request without a valid variantId', async () => {
    const missing = await request(app).post('/api/ai/substitutes').send({});
    expect(missing.status).toBe(400);

    const wrongType = await request(app).post('/api/ai/substitutes').send({ variantId: 'banana' });
    expect(wrongType.status).toBe(400);
  });
});
