import { beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { seed } from '../src/db/seed';

beforeAll(async () => {
  await seed();
});

describe('POST /api/coupons/validate', () => {
  it('validates BBFIRST100 with sufficient subtotal', async () => {
    const res = await request(app).post('/api/coupons/validate').send({ code: 'BBFIRST100', subtotalInr: 1500 });
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
    expect(res.body.discountInr).toBe(1100);
  });

  it('rejects BBFIRST100 with insufficient subtotal', async () => {
    const res = await request(app).post('/api/coupons/validate').send({ code: 'BBFIRST100', subtotalInr: 1000 });
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(false);
  });

  it('validates FRESH15 with 15% off capped at 1150', async () => {
    const res = await request(app).post('/api/coupons/validate').send({ code: 'FRESH15', subtotalInr: 10000 });
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
    expect(res.body.discountInr).toBe(1150);
  });

  it('rejects an unknown code', async () => {
    const res = await request(app).post('/api/coupons/validate').send({ code: 'NOPE', subtotalInr: 5000 });
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(false);
  });

  it('rejects a request with missing fields', async () => {
    const res = await request(app).post('/api/coupons/validate').send({ code: 'BBFIRST100' });
    expect(res.status).toBe(400);
  });
});
