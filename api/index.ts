import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/index.js';

const { app } = createApp();

/**
 * Restores the original `/api/...` or `/uploads/...` path forwarded via `__path`
 * from `vercel.json` rewrites before dispatching into Express.
 */
export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://localhost');
  const rewrittenPath = parsed.searchParams.get('__path');
  if (rewrittenPath) {
    parsed.searchParams.delete('__path');
    const restSearch = parsed.searchParams.toString();
    req.url = restSearch ? `${rewrittenPath}?${restSearch}` : rewrittenPath;
  }
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
