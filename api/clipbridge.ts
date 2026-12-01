import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { json } from './_lib/core.js';
import { byteRange, memberDownload } from './_lib/download-grant.js';
import {
  CLIPBRIDGE_BYTES,
  CLIPBRIDGE_DOWNLOAD,
  CLIPBRIDGE_FILENAME,
  CLIPBRIDGE_SHA256,
} from '../src/lib/downloads.js';

const allowDownload = memberDownload(
  CLIPBRIDGE_DOWNLOAD,
  '__Secure-qx_clipbridge',
  'clipbridge-download:',
);
const etag = `"${CLIPBRIDGE_SHA256}"`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!(await allowDownload(req, res))) return;
  const rangeValue =
    req.headers['if-range'] && req.headers['if-range'] !== etag ? undefined : req.headers.range;
  const range = rangeValue ? byteRange(rangeValue, CLIPBRIDGE_BYTES) : null;
  if (rangeValue && !range) {
    res.setHeader('Content-Range', `bytes */${CLIPBRIDGE_BYTES}`);
    return res.status(416).end();
  }
  const file = await open(join(process.cwd(), 'private-downloads', CLIPBRIDGE_FILENAME), 'r').catch(
    () => null,
  );
  if (!file) return json(res, 503, { error: '安装包暂不可用，请稍后重试' });
  try {
    if ((await file.stat()).size !== CLIPBRIDGE_BYTES)
      return json(res, 503, { error: '安装包暂不可用，请稍后重试' });

    res.statusCode = range ? 206 : 200;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${CLIPBRIDGE_FILENAME}"`);
    res.setHeader('Content-Length', range ? range.end - range.start + 1 : CLIPBRIDGE_BYTES);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('ETag', etag);
    if (range)
      res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${CLIPBRIDGE_BYTES}`);
    if (req.method === 'HEAD') return res.end();
    res.flushHeaders();
    await pipeline(file.createReadStream({ ...range, autoClose: false }), res);
  } catch {
    if (!res.headersSent && !res.destroyed)
      return json(res, 502, { error: '下载连接失败，请稍后重试' });
    if (!res.destroyed && !res.writableEnded) res.destroy();
  } finally {
    await file.close();
  }
}
