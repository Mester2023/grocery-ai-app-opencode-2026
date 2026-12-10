import { beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { seed } from '../src/db/seed';
import { getProducts } from '../src/services/catalog.service';

beforeAll(async () => {
  await seed();
});

async function findVariantId(productName: string, packSize: string): Promise<number> {
  const products = await getProducts({});
  for (const p of products) {
    if (p.name === productName) {
      const v = p.variants.find((v) => v.packSize === packSize);
      if (v) return v.id;
    }
  }
  throw new Error(`Variant not found: ${productName} / ${packSize}`);
}

const baseOrder = {
  customerName: 'Test User',
  customerPhone: '9876543210',
  customerEmail: 'test@example.com',
  addressLine: '123 Main St',
  locality: 'Bengaluru',
  pincode: '560001',
  deliverySlot: 'Tomorrow 7 AM - 10 PM',
};

describe('POST /api/orders', () => {
  it('creates an order without coupon', async () => {
    const variantId = await findVariantId('Banana', '1 kg');
    const res = await request(app)
      .post('/api/orders')
      .send({ ...baseOrder, items: [{ variantId, quantity: 1 }] });
    expect(res.status).toBe(201);
    expect(res.body.orderNumber).toMatch(/^BB-\d{4}-\d{4}$/);
    expect(res.body.status).toBe('Confirmed');
    expect(res.body.subtotalInr).toBe(149);
    expect(res.body.discountInr).toBe(0);
    expect(res.body.deliveryFeeInr).toBe(130);
    expect(res.body.totalInr).toBe(279);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(1);
  });

  it('applies a coupon and computes totals', async () => {
    const cashewsId = await findVariantId('Cashews 250g', '250 g');
    const almondsId = await findVariantId('Almonds 500g', '500 g');
    const res = await request(app)
      .post('/api/orders')
      .send({
        ...baseOrder,
        items: [
          { variantId: cashewsId, quantity: 1 },
          { variantId: almondsId, quantity: 1 },
        ],
        couponCode: 'BBFIRST100',
      });
    expect(res.status).toBe(201);
    expect(res.body.subtotalInr).toBe(1710);
    expect(res.body.discountInr).toBe(1100);
    expect(res.body.deliveryFeeInr).toBe(130);
    expect(res.body.totalInr).toBe(740);
  });

  it('returns 400 when the coupon is invalid', async () => {
    const variantId = await findVariantId('Banana', '1 kg');
    const res = await request(app)
      .post('/api/orders')
      .send({ ...baseOrder, items: [{ variantId, quantity: 1 }], couponCode: 'NOPE' });
    expect(res.status).toBe(400);
  });

  it('gives free delivery when subtotal after discount >= 1499', async () => {
    const riceId = await findVariantId('Basmati Rice 5kg', '5 kg');
    const cashewsId = await findVariantId('Cashews 250g', '250 g');
    const butterId = await findVariantId('Butter 250g', '500 g');
    const res = await request(app)
      .post('/api/orders')
      .send({
        ...baseOrder,
        items: [
          { variantId: riceId, quantity: 1 },
          { variantId: cashewsId, quantity: 1 },
          { variantId: butterId, quantity: 1 },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.subtotalInr).toBe(1670);
    expect(res.body.deliveryFeeInr).toBe(10);
    expect(res.body.totalInr).toBe(1680);
  });

  it('returns 409 when stock is insufficient', async () => {
    const variantId = await findVariantId('Banana', '5 kg');
    const res = await request(app)
      .post('/api/orders')
      .send({ ...baseOrder, items: [{ variantId, quantity: 1 }] });
    expect(res.status).toBe(409);
  });

  it('returns 404 for an unknown order number', async () => {
    const res = await request(app).get('/api/orders/BB-0000-0000');
    expect(res.status).toBe(404);
  });
});

describe('GET /api/orders/:orderNumber', () => {
  it('fetches an order with items', async () => {
    const onionId = await findVariantId('Onion', '500 g');
    const createRes = await request(app)
      .post('/api/orders')
      .send({ ...baseOrder, items: [{ variantId: onionId, quantity: 2 }] });
    expect(createRes.status).toBe(201);
    const orderNumber = createRes.body.orderNumber;

    const res = await request(app).get(`/api/orders/${orderNumber}`);
    expect(res.status).toBe(200);
    expect(res.body.orderNumber).toBe(orderNumber);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(2);
    expect(res.body.items[0].productNameSnapshot).toBe('Onion');
    expect(res.body.items[0].packSizeSnapshot).toBe('500 g');
  });
});
