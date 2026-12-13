import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createApp } from './server/app.ts';
import { loadServerConfig } from './server/config.ts';

async function startServer() {
  const config = loadServerConfig();
  const app = createApp({ config });
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`LIFEBRIDGE AI server listening on http://0.0.0.0:${config.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LIFEBRIDGE AI server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
