import { Router } from 'express';
import { getProducts } from '../services/catalog.service';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const organicOnly = req.query.organicOnly === 'true';
    const inStockOnly = req.query.inStockOnly === 'true';

    const products = await getProducts({ category, search, organicOnly, inStockOnly });
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
