import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rename, rm, rmdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import {
  CLIPBRIDGE_BYTES,
  CLIPBRIDGE_DOWNLOAD,
  CLIPBRIDGE_FILENAME,
  CLIPBRIDGE_SHA256,
  CLIPBRIDGE_VERSION,
} from '../src/lib/downloads.ts';

const destination = join('public', CLIPBRIDGE_DOWNLOAD.slice(1));
const source = `https://github.com/1786329860/qingxia/releases/download/clipbridge-v${CLIPBRIDGE_VERSION}/${CLIPBRIDGE_FILENAME}`;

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
  if (await matchesRelease(destination)) return;

  await mkdir(dirname(destination), { recursive: true });
  const cache = join('node_modules', '.cache');
  await mkdir(cache, { recursive: true });
  const staging = await mkdtemp(join(cache, 'qingxia-download-'));
  const archive = join(staging, CLIPBRIDGE_FILENAME);
  try {
    const response = await fetch(source, { signal: AbortSignal.timeout(240_000) });
    if (!response.ok || !response.body)
      throw new Error(`Download source returned ${response.status}`);
    await pipeline(response.body, createWriteStream(archive));
    if (!(await matchesRelease(archive))) {
      throw new Error(`Invalid size or SHA-256 for ${CLIPBRIDGE_FILENAME}`);
    }
    await rename(archive, destination);
    console.log(`已准备同站下载 ${CLIPBRIDGE_FILENAME}。`);
  } finally {
    await rm(archive, { force: true });
    await rmdir(staging);
  }
}
