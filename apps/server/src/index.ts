import 'dotenv/config';
import express from 'express';
import type { HealthResponse } from '@octoland/contracts';
import { authConfigured, authRouter } from './auth.js';

const app = express();
const port = Number(process.env.PORT ?? 3001);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error(`PORT must be an integer between 1 and 65535; received "${process.env.PORT}"`);
}

app.disable('x-powered-by');
const allowedOrigins = new Set(
  (process.env.WEB_ORIGINS ?? 'http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
);

app.use((request, response, next) => {
  const origin = request.get('origin');
  if (origin && allowedOrigins.has(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (request.method === 'OPTIONS') {
    response.sendStatus(origin && allowedOrigins.has(origin) ? 204 : 403);
    return;
  }
  next();
});
app.use(express.json({ limit: '10kb' }));
app.use('/api/auth', authRouter);

app.get('/api/health', (_request, response) => {
  const health: HealthResponse = {
    service: 'octoland-api',
    status: 'ok',
    multiplayer: 'not-configured',
    database: authConfigured ? 'configured' : 'not-configured',
  };
  response.json(health);
});

const host = process.env.HOST ?? '127.0.0.1';
const server = app.listen(port, host, () => {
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
