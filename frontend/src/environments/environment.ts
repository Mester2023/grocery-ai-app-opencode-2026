/**
 * Development environment.
 *
 * `apiBaseUrl` is the single source of truth for the backend origin;
 * `src/app/core/api.config.ts` reads it (via the `API_BASE_URL` token).
 * Local default MUST stay http://localhost:8000/api so `ng serve` +
 * local backend keep working unchanged.
 */
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8000/api',
};
