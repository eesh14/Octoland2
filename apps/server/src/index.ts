import express from 'express';
import type { HealthResponse } from '@octoland/contracts';

const app = express();
const port = Number(process.env.PORT ?? 3001);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error(`PORT must be an integer between 1 and 65535; received "${process.env.PORT}"`);
}

app.disable('x-powered-by');
app.get('/api/health', (_request, response) => {
  const health: HealthResponse = {
    service: 'octoland-api',
    status: 'ok',
    multiplayer: 'not-configured',
    database: 'not-configured',
  };
  response.json(health);
});

const server = app.listen(port, '127.0.0.1', () => {
  console.info(`Octoland API listening on http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close((error) => {
      if (error) {
        console.error('Failed to close the Octoland API cleanly.', error);
        process.exitCode = 1;
      }
    });
  });
}
