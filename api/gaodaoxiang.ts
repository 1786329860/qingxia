import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { json } from './_lib/core.js';
import { byteRange, memberDownload } from './_lib/download-grant.js';
import {
  GAODAOXIANG_BYTES,
  GAODAOXIANG_DOWNLOAD,
  GAODAOXIANG_FILENAME,
  GAODAOXIANG_SHA256,
} from '../src/lib/gaodaoxiang.js';

const allowDownload = memberDownload(
  GAODAOXIANG_DOWNLOAD,
  '__Secure-qx_installer',
  'gaodaoxiang-download:',
);
const etag = `"${GAODAOXIANG_SHA256}"`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!(await allowDownload(req, res))) return;

  const storageUrl = process.env.SUPABASE_URL;
  const storageKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!storageUrl || !storageKey) return json(res, 503, { error: '下载服务暂不可用' });
  const rangeValue =
    req.headers['if-range'] && req.headers['if-range'] !== etag ? undefined : req.headers.range;
  const range = rangeValue ? byteRange(rangeValue, GAODAOXIANG_BYTES) : null;
  if (rangeValue && !range) {
    res.setHeader('Content-Range', `bytes */${GAODAOXIANG_BYTES}`);
    return res.status(416).end();
  }
  const expectedBytes = range ? range.end - range.start + 1 : GAODAOXIANG_BYTES;
  const contentRange = range ? `bytes ${range.start}-${range.end}/${GAODAOXIANG_BYTES}` : null;
  const controller = new AbortController();
  const expireConnection = setTimeout(() => controller.abort(), 15000);
  res.once('close', () => controller.abort());
  try {
    const headers = new Headers({
      apikey: storageKey,
      Authorization: 'Bearer ' + storageKey,
      'Accept-Encoding': 'identity',
    });
    if (range) headers.set('Range', `bytes=${range.start}-${range.end}`);
    const upstream = await fetch(
      new URL(`/storage/v1/object/desktop-installers/${GAODAOXIANG_FILENAME}`, storageUrl),
      { method: req.method, headers, redirect: 'error', signal: controller.signal },
    );
    clearTimeout(expireConnection);
    if (
      upstream.status !== (range ? 206 : 200) ||
      Number(upstream.headers.get('content-length')) !== expectedBytes ||
      (range && upstream.headers.get('content-range') !== contentRange) ||
      (req.method === 'GET' && !upstream.body)
    ) {
      await upstream.body?.cancel();
      return json(res, 502, { error: '暂时无法读取安装包，请稍后重试' });
    }

    res.statusCode = range ? 206 : 200;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${GAODAOXIANG_FILENAME}"`);
    res.setHeader('Content-Length', expectedBytes);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('ETag', etag);
    if (contentRange) res.setHeader('Content-Range', contentRange);
    if (req.method === 'HEAD') return res.end();
    res.flushHeaders();
    await pipeline(Readable.fromWeb(upstream.body as ReadableStream<Uint8Array>), res);
  } catch {
    if (!res.headersSent && !res.destroyed)
      return json(res, 502, { error: '下载连接失败，请稍后重试' });
    if (!res.destroyed && !res.writableEnded) res.destroy();
  } finally {
    clearTimeout(expireConnection);
  }
}
