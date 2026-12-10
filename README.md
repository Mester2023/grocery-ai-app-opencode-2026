# GroceryAiApp

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.1.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Live site (GitHub Pages)

The static frontend is live at
<https://mester2023.github.io/grocery-ai-app-opencode-2026/> via
`.github/workflows/pages.yml` (push to `main` touching `frontend/**`, or
manual dispatch). Pages cannot run the Node/Express + Turso backend in
`backend/` — for live product/AI/order data, host the backend separately
first (one-click Render Blueprint: `render.yaml` at the repo root, see
`deploy/README.md` → "Host the backend (get your `API_BASE_URL`)"), then
set the repo variable `API_BASE_URL` to `https://<hosted-backend>/api`
(Settings → Secrets and variables → Actions → Variables) and re-run the
Pages workflow. Details: `deploy/README.md`.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
