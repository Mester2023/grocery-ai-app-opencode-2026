import { Router } from 'express';
import { z } from 'zod';
import { getSubstitutes, recipeToCart, VariantNotFoundError } from '../services/ai.service';

const recipeToCartSchema = z
  .object({
    recipe: z.string().trim().min(1).optional(),
    prompt: z.string().trim().min(1).optional(),
    dish: z.string().trim().min(1).optional(),
    query: z.string().trim().min(1).optional(),
    servings: z.number().int().min(1).max(20).optional(),
  })
  .refine((d) => Boolean(d.recipe ?? d.prompt ?? d.dish ?? d.query), {
    message: 'recipe is required',
    path: ['recipe'],
  });

const substitutesSchema = z.object({
  variantId: z.number().int().positive(),
});

const router = Router();

router.post('/recipe-to-cart', async (req, res) => {
  try {
    const parsed = recipeToCartSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body', details: parsed.error.issues });
    }
    const recipe = (parsed.data.recipe ?? parsed.data.prompt ?? parsed.data.dish ?? parsed.data.query)!;
    const result = await recipeToCart({ recipe, servings: parsed.data.servings });
    return res.json(result);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/substitutes', async (req, res) => {
  try {
    const parsed = substitutesSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body', details: parsed.error.issues });
    }
    const result = await getSubstitutes(parsed.data.variantId);
    return res.json(result);
  } catch (err) {
    if (err instanceof VariantNotFoundError) {
      return res.status(404).json({ error: err.message });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
