import path from 'node:path';
import fs from 'node:fs';
import { config } from 'dotenv';

function findEnvFile(startDir: string): string | undefined {
  let dir = startDir;
  while (true) {
    const candidate = path.join(dir, '.env');
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

const envPath = findEnvFile(process.cwd());
if (envPath) {
  config({ path: envPath });
}

export interface Env {
  databaseUrl: string;
  authToken?: string;
  port: number;
}

export interface LLMEnv {
  /** Undefined when LLM_API_KEY is unset/empty — callers must use the offline fallback. */
  apiKey?: string;
  /** OpenAI-compatible base URL (no trailing slash handling needed by callers). */
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

export function getLLMEnv(): LLMEnv {
  const apiKey = process.env.LLM_API_KEY?.trim() || undefined;
  const baseUrl = (process.env.LLM_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.LLM_MODEL?.trim() || 'gpt-4o-mini';
  const parsedTimeout = Number(process.env.LLM_TIMEOUT_MS ?? '');
  const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 10_000;
  return { apiKey, baseUrl, model, timeoutMs };
}

export function getEnv(): Env {
  if (process.env.NODE_ENV === 'test') {
    return { databaseUrl: 'file:./test.db', port: 8000 };
  }
  return {
    databaseUrl: process.env.TURSO_DATABASE_URL ?? 'file:./local.db',
    authToken: process.env.TURSO_AUTH_TOKEN,
    port: Number(process.env.PORT ?? 8000),
  };
}
