import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rename, rm, rmdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import {
  CLIPBRIDGE_BYTES,
  CLIPBRIDGE_FILENAME,
  CLIPBRIDGE_LEGACY_PATH,
  CLIPBRIDGE_PART_BYTES,
  CLIPBRIDGE_SHA256,
} from '../src/lib/downloads.ts';

const destination = join('private-downloads', CLIPBRIDGE_FILENAME);

async function matchesRelease(file) {
  const info = await stat(file).catch((error) => {
    if (error.code === 'ENOENT') return;
    throw error;
  });
  if (!info?.isFile() || info.size !== CLIPBRIDGE_BYTES) return false;
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex') === CLIPBRIDGE_SHA256;
}

export async function prepareDownloads() {
  const legacyFile = CLIPBRIDGE_LEGACY_PATH.slice(1);
  await Promise.all(['public', 'dist'].map((root) => rm(join(root, legacyFile), { force: true })));
  if (await matchesRelease(destination)) return;
  const storageUrl = process.env.SUPABASE_URL;
  const storageKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!storageUrl || !storageKey) {
    if (process.env.VERCEL_ENV === 'production')
      throw new Error('Private desktop installer storage is not configured for production');
    return;
  }

  await mkdir(dirname(destination), { recursive: true });
  const cache = join('node_modules', '.cache');
  await mkdir(cache, { recursive: true });
  const staging = await mkdtemp(join(cache, 'qingxia-download-'));
  const archive = join(staging, CLIPBRIDGE_FILENAME);
  try {
    for (const [index, bytes] of CLIPBRIDGE_PART_BYTES.entries()) {
      const part = `${CLIPBRIDGE_FILENAME}.part${index + 1}`;
      const response = await fetch(
        new URL(`/storage/v1/object/desktop-installers/${part}`, storageUrl),
        {
          headers: {
            apikey: storageKey,
            Authorization: 'Bearer ' + storageKey,
            'Accept-Encoding': 'identity',
          },
          redirect: 'error',
          signal: AbortSignal.timeout(150_000),
        },
      );
      if (
        !response.ok ||
        !response.body ||
        Number(response.headers.get('content-length')) !== bytes
      ) {
        await response.body?.cancel();
        throw new Error(
          `Private installer part ${index + 1} returned invalid size or HTTP ${response.status}`,
        );
      }
      await pipeline(response.body, createWriteStream(archive, { flags: 'a' }));
    }
    if (!(await matchesRelease(archive))) {
      throw new Error(`Invalid size or SHA-256 for ${CLIPBRIDGE_FILENAME}`);
    }
    await rename(archive, destination);
    console.log(`已校验并准备会员下载 ${CLIPBRIDGE_FILENAME}。`);
  } finally {
    await rm(archive, { force: true });
    await rmdir(staging);
  }
}
