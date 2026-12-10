/**
 * Production environment (selected via `fileReplacements` in angular.json).
 *
 * The GitHub Pages workflow (.github/workflows/pages.yml) rewrites this
 * file in CI when the repository variable `API_BASE_URL` is set — e.g.
 * `https://<hosted-backend>/api`. When the variable is unset, this
 * localhost placeholder is shipped as-is (GitHub Pages is static-only and
 * cannot run the Express/Turso backend; see deploy/README.md).
 */
export const environment = {
  production: true,
  apiBaseUrl: 'http://localhost:8000/api',
};
