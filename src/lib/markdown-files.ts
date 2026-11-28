import { glob as findFiles } from 'node:fs/promises';
import { join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { glob, type DataStore, type Loader } from 'astro/loaders';

type Options = Parameters<typeof glob>[0];

/** Keep Astro's Markdown renderer and entry IDs, but sync each document independently. */
export function markdownFiles(options: Options): Loader {
  return {
    name: 'markdown-files',
    async load(context) {
      const { config, logger, store, watcher } = context;
      const root = fileURLToPath(config.root);
      const base = fileURLToPath(new URL(options.base ?? '.', config.root));
      const patterns = [options.pattern].flat();
      const sourcePath = (filename: string) => relative(root, join(base, filename)).split(sep).join('/');

      function keysFor(filePath: string) {
        return store.entries().filter(([, entry]) => entry.filePath === filePath).map(([id]) => id);
      }

      async function sync(filename: string, removed = false) {
        const filePath = sourcePath(filename);
        const remove = () => keysFor(filePath).forEach(id => store.delete(id));
        if (removed) {
          remove();
          return;
        }

        // A glob removes stale keys after loading. Limit that cleanup to this document.
        const fileStore: DataStore = {
          ...store,
          keys: () => keysFor(filePath),
          set(entry) {
            if (entry.rendered || entry.deferredRender) return store.set(entry);
            // Astro has already logged the Markdown rendering error.
            remove();
            return false;
          },
        };
        const literal = filename.replace(/[\\[\]{}()*?|!+@]/g, '\\$&');
        try {
          await glob({ ...options, pattern: literal }).load({ ...context, watcher: undefined, store: fileStore });
        } catch (error) {
          remove();
          logger.error(`Skipping ${filePath}: ${error instanceof Error ? error.message : error}`);
        }
      }

      async function initialLoad() {
        // Astro hashes the central config, so a schema edited inside a section
        // needs a fresh validation even when the Markdown itself is unchanged.
        store.clear();
        for await (const filename of findFiles(patterns, { cwd: base })) {
          await sync(filename);
        }
      }

      let pending = initialLoad();
      if (watcher) {
        watcher.add(base);
        watcher.on('all', (event, file) => {
          if (event !== 'add' && event !== 'change' && event !== 'unlink') return;
          const filename = relative(base, resolve(file)).split(sep).join('/');
          if (filename.startsWith('../') || !patterns.some(pattern => posix.matchesGlob(filename, pattern))) return;
          pending = pending.then(() => sync(filename, event === 'unlink'));
        });
      }
      await pending;
    },
  };
}
