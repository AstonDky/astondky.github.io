import { build } from 'astro';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME_SECTIONS } from '../src/config/navigation.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const sections = HOME_SECTIONS.map(section => section.id);
const output = path.join(root, 'dist');
const cache = path.join(root, '.astro');
// The OS releases this local lock when Node exits, including on interruption.
const lock = createServer(socket => socket.destroy());
const lockKey = createHash('sha256').update(root).digest('hex').slice(0, 24);
const lockName = 'homepage-build-' + lockKey;
const lockAddress = process.platform === 'win32' ? '\\\\.\\pipe\\' + lockName
  : process.platform === 'linux' ? '\0' + lockName : path.join(cache, 'build.sock');
await mkdir(cache, { recursive: true });
await new Promise((resolve, reject) => {
  lock.once('error', error => reject(error.code === 'EADDRINUSE'
    ? new Error('Another build is running in this checkout.') : error));
  lock.listen(lockAddress, resolve);
});
let staging;

// Rollup compiles even dynamic imports. Exclude a failed section's entry and
// detail routes when building the remaining sections.
function excludeSections(disabled) {
  const homeEntry = /(?:^|\/)modules\/([^/]+)\/Home\.astro$/;
  return {
    name: 'homepage-section-isolation',
    enforce: 'pre',
    resolveId(source) {
      const section = source.match(homeEntry)?.[1];
      if (section && disabled.has(section)) {
        return path.join(root, 'src/components/home/Unavailable.astro').replaceAll('\\', '/');
      }
    },
    load(id) {
      const section = id.match(/\/src\/modules\/([^/]+)\/pages\/[^/]+\.astro$/)?.[1];
      if (section && disabled.has(section)) {
        return '---\nexport function getStaticPaths() { return []; }\n---\n';
      }
    },
  };
}

let attempt = 0;
async function compile(enabled) {
  const directory = path.join(staging, String(++attempt));
  const disabled = new Set(sections.filter(section => !enabled.includes(section)));
  await build({
    root,
    outDir: directory,
    vite: { plugins: disabled.size ? [excludeSections(disabled)] : [] },
  });
  return directory;
}

async function buildSite() {
  try {
    return await compile(sections);
  } catch (error) {
    console.error('Full site build failed:', error.message);
  }

  // A broken shared layout must leave the previous site intact. If the shell
  // builds, add sections back individually, retaining the last successful build.
  const enabled = [];
  let complete = await compile(enabled);
  for (const section of sections) {
    try {
      complete = await compile([...enabled, section]);
      enabled.push(section);
    } catch (error) {
      console.error(`[${section}] Excluded from this build: ${error.message}`);
    }
  }
  const excluded = sections.filter(section => !enabled.includes(section));
  if (excluded.length) console.warn(`Unavailable sections: ${excluded.join(', ')}`);
  return complete;
}

let keepBackup = false;
try {
  staging = await mkdtemp(path.join(cache, 'build-'));
  const complete = await buildSite();
  const previous = path.join(staging, 'previous');
  let replaced = false;
  try {
    await rename(output, previous);
    replaced = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await rename(complete, output);
  } catch (error) {
    if (replaced) {
      try { await rename(previous, output); }
      catch (restoreError) {
        keepBackup = true;
        throw new AggregateError([error, restoreError], `Could not restore dist; previous site is at ${previous}`);
      }
    }
    throw error;
  }
} finally {
  lock.close();
  if (staging && !keepBackup) await rm(staging, { recursive: true, force: true });
}
