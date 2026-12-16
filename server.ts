import path from 'node:path';
import fs from 'node:fs/promises';
import express from 'express';
import type { Request, Response } from 'express';
import { POST as agroAiPost } from './api/agro-ai.ts';

const PORT = Number(process.env.PORT) || 3000;

async function handleAgroAi(req: Request, res: Response): Promise<void> {
  const webRequest = new globalThis.Request('http://localhost/api/agro-ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req.body ?? {}),
  });
  const webResponse = await agroAiPost(webRequest);
  const payload = await webResponse.json();
  res.status(webResponse.status).json(payload);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.post('/api/agro-ai', (req, res) => {
    void handleAgroAi(req, res);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = await fs.readFile(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CulticaTech server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
