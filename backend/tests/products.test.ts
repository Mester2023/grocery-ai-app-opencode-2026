import { beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { seed } from '../src/db/seed';

beforeAll(async () => {
  await seed();
});

describe('GET /api/products', () => {
  it('returns all products with nested variants', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    for (const p of res.body) {
      expect(Array.isArray(p.variants)).toBe(true);
      for (const v of p.variants) {
        expect(v).toHaveProperty('packSize');
        expect(v).toHaveProperty('sku');
        expect(v).toHaveProperty('mrpInr');
        expect(v).toHaveProperty('sellingPriceInr');
        expect(v).toHaveProperty('stockQuantity');
      }
    }
  });

  it('filters by category slug', async () => {
    const res = await request(app).get('/api/products?category=fruits-vegetables');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(6);
    for (const p of res.body) {
      expect(p.categorySlug).toBe('fruits-vegetables');
    }
  });

  it('filters by search', async () => {
    const res = await request(app).get('/api/products?search=mango');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].name).toContain('Mango');
  });

  it('filters by organicOnly', async () => {
    const res = await request(app).get('/api/products?organicOnly=true');
    expect(res.status).toBe(200);
    for (const p of res.body) {
      expect(p.isOrganic).toBe(1);
    }
  });

  it('filters by inStockOnly', async () => {
    const res = await request(app).get('/api/products?inStockOnly=true');
    expect(res.status).toBe(200);
    for (const p of res.body) {
      expect(p.variants.some((v: any) => v.stockQuantity > 0)).toBe(true);
    }
  });
});
