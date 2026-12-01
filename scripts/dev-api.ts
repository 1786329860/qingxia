import type { Plugin } from 'vite';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import events from '../api/events';
import admin from '../api/admin';
import resolve from '../api/resolve';
import community from '../api/community';
import reminders from '../api/reminders';
import suno from '../api/suno';
import gaodaoxiang from '../api/gaodaoxiang';
import clipbridge from '../api/clipbridge';
import { CLIPBRIDGE_DOWNLOAD, CLIPBRIDGE_LEGACY_PATH, DOWNLOADS_PATH } from '../src/lib/downloads';
const handlers: Record<string, (req: VercelRequest, res: VercelResponse) => Promise<unknown>> = {
  '/api/events': events,
  '/api/admin': admin,
  '/api/resolve': resolve,
  '/api/community': community,
  '/api/reminders': reminders,
  '/api/suno': suno,
  '/api/gaodaoxiang': gaodaoxiang,
  [CLIPBRIDGE_DOWNLOAD]: clipbridge,
};
export function localApi(): Plugin {
  return {
    name: 'qingxia-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', `http://${req.headers.host}`);
        if (url.pathname === CLIPBRIDGE_LEGACY_PATH) {
          res.writeHead(307, { Location: DOWNLOADS_PATH, 'Cache-Control': 'no-store' });
          return res.end();
        }
        const handler = handlers[url.pathname];
        if (!handler) return next();
        let raw = '';
        try {
          for await (const chunk of req) {
            raw += chunk;
            const upload =
              url.pathname === '/api/community' &&
              req.method === 'POST' &&
              url.searchParams.get('kind') === 'gifs' &&
              url.searchParams.get('manage') === '1';
            if (Buffer.byteLength(raw) > (upload ? 2_800_000 : 16384)) {
              res.statusCode = 413;
              res.end('请求过大');
              return;
            }
          }
          const request = req as VercelRequest;
          request.query = Object.fromEntries(url.searchParams.entries());
          request.body = raw;
          const response = res as VercelResponse;
          response.status = (code: number) => {
            res.statusCode = code;
            return response;
          };
          response.json = (value: unknown) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(value));
            return response;
          };
          await handler(request, response);
        } catch {
          if (!res.headersSent && !res.destroyed) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: '服务暂不可用，请检查服务端环境配置。' }));
          } else if (!res.destroyed && !res.writableEnded) {
            res.destroy();
          }
        }
      });
    },
  };
}
