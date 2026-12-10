import { Router } from 'express';
import { z } from 'zod';
import { validateCoupon } from '../services/coupon.service';

const couponValidateSchema = z.object({
  code: z.string().min(1),
  subtotalInr: z.number().int(),
});

const router = Router();

router.post('/validate', async (req, res) => {
  try {
    const parsed = couponValidateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body', details: parsed.error.issues });
    }
    const { code, subtotalInr } = parsed.data;
    const result = await validateCoupon(code, subtotalInr);
    if (result.valid && result.discountInr !== undefined) {
      return res.json({ valid: true, code, discountInr: result.discountInr });
    }
    return res.status(200).json({ valid: false, code, error: result.error });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
