import { Router } from 'express';
import { z } from 'zod';
import {
  createOrder,
  getOrderByNumber,
  StockShortageError,
  InvalidOrderError,
  InvalidCouponError,
  OrderNotFoundError,
} from '../services/checkout.service';

const orderItemSchema = z.object({
  variantId: z.number().int(),
  quantity: z.number().int().min(1),
});

const createOrderSchema = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().min(1),
  customerEmail: z.string().email(),
  addressLine: z.string().min(1),
  locality: z.string().min(1),
  pincode: z.string().min(1),
  deliverySlot: z.string().min(1),
  items: z.array(orderItemSchema).min(1),
  couponCode: z.string().min(1).optional(),
});

const router = Router();

router.post('/', async (req, res) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body', details: parsed.error.issues });
    }
    const order = await createOrder(parsed.data);
    return res.status(201).json(order);
  } catch (err) {
    if (err instanceof StockShortageError) {
      return res.status(409).json({
        error: 'Insufficient stock',
        variantId: err.variantId,
        requested: err.requested,
        available: err.available,
      });
    }
    if (err instanceof InvalidOrderError) {
      return res.status(400).json({ error: err.message });
    }
    if (err instanceof InvalidCouponError) {
      return res.status(400).json({ error: err.message });
    }
    if (err instanceof OrderNotFoundError) {
      return res.status(404).json({ error: err.message });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:orderNumber', async (req, res) => {
  try {
    const order = await getOrderByNumber(req.params.orderNumber);
    return res.json(order);
  } catch (err) {
    if (err instanceof OrderNotFoundError) {
      return res.status(404).json({ error: err.message });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
