import { createClient } from '@libsql/client';
import { getEnv } from '../config/env';

const env = getEnv();

export const client = createClient({
  url: env.databaseUrl,
  authToken: env.authToken,
});
