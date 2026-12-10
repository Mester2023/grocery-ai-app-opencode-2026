import express from 'express';
import cors from 'cors';
import { client } from './db/client';
import productsRoutes from './routes/products.routes';
import couponsRoutes from './routes/coupons.routes';
import ordersRoutes from './routes/orders.routes';
import aiRoutes from './routes/ai.routes';

const app = express();
app.use(cors());
app.use(express.json());

// Health check: verify database connectivity
app.get('/health', async (_req, res) => {
  try {
    await client.execute('SELECT 1');
    res.json({ status: 'ok' });
  } catch (err) {
    console.error(err);
    res.status(503).json({ status: 'error', message: 'Database connection failed' });
  }
});

app.use('/api/products', productsRoutes);
app.use('/api/coupons', couponsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/ai', aiRoutes);

export default app;
