import app from './app';

// Server entry point (Milestone 4 fix).
// `app.ts` only builds/exports the Express app; nothing called listen(), so
// `npm start` exited immediately and nothing served :8000. This module is the
// single place that binds a port.
const parsedPort = Number(process.env.PORT ?? 8000);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8000;

const server = app.listen(port, () => {
  console.log(`grocery-ai backend listening on http://localhost:${port}`);
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    // Force-exit if connections hang during shutdown.
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}

export default server;
