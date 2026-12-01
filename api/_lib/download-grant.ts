import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { json, sameOrigin, secret } from './core.js';
import { verifiedMember } from './member.js';

const grantSeconds = 300;

export function memberDownload(path: string, cookieName: string, scope: string) {
  const sign = (value: string, key: string) =>
    createHmac('sha256', key)
      .update(scope + value)
      .digest();
  const cookie = (value: string, age: number) =>
    `${cookieName}=${value}; Path=${path}; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;

  return async (req: VercelRequest, res: VercelResponse) => {
    res.setHeader('Cache-Control', 'private, no-store, no-transform');
    if (req.method === 'DELETE' || req.method === 'POST') {
      if (!sameOrigin(req)) {
        json(res, 403, { error: '请求来源不受支持' });
        return false;
      }
      if (req.method === 'DELETE') {
        res.setHeader('Set-Cookie', cookie('', 0));
      } else {
        const key = secret();
        if (key.length < 32) {
          json(res, 503, { error: '下载服务暂不可用' });
          return false;
        }
        try {
          if (!(await verifiedMember(req))) {
            json(res, 401, { error: '请登录轻匣后下载' });
            return false;
          }
        } catch {
          json(res, 502, { error: '暂时无法验证登录状态，请稍后重试' });
          return false;
        }
        const value = `${Math.floor(Date.now() / 1000) + grantSeconds}.${randomBytes(16).toString('hex')}`;
        res.setHeader(
          'Set-Cookie',
          cookie(`${value}.${sign(value, key).toString('base64url')}`, grantSeconds),
        );
      }
      res.status(204).end();
      return false;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD, POST, DELETE');
      json(res, 405, { error: '不支持的请求方式' });
      return false;
    }
    const value = req.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1);
    const match = /^(\d{10})\.([\da-f]{32})\.([\w-]{43})$/.exec(value ?? '');
    const key = secret();
    if (key.length >= 32 && match) {
      const [, expiry, nonce, mac] = match;
      const now = Math.floor(Date.now() / 1000);
      if (
        Number(expiry) > now &&
        Number(expiry) <= now + grantSeconds &&
        timingSafeEqual(sign(`${expiry}.${nonce}`, key), Buffer.from(mac, 'base64url'))
      )
        return true;
    }
    json(res, 401, { error: '请登录轻匣后从工具下载页重新发起下载' });
    return false;
  };
}

export function byteRange(range: string, bytes: number) {
  const match = /^bytes=(\d{0,12})-(\d{0,12})$/.exec(range);
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const suffix = Number(match[2]);
    return suffix > 0 ? { start: Math.max(0, bytes - suffix), end: bytes - 1 } : null;
  }
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), bytes - 1) : bytes - 1;
  return start <= end ? { start, end } : null;
}
