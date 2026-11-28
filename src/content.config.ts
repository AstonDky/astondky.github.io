import { defineCollection } from 'astro:content';
import { markdownFiles } from './lib/markdown-files';
import type { ModuleCollections } from './lib/collection-schema';
import type { Loader } from 'astro/loaders';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

type SectionModule = { default: ReturnType<typeof defineCollection>; copyFiles?: string[] };
const entries = import.meta.glob<SectionModule>('./modules/*/collection.ts');
const copyFiles = new Set<string>();
const empty = defineCollection({ loader: async () => [] });
type SectionCollection<K extends string> = K extends keyof ModuleCollections ? ModuleCollections[K] : typeof empty;

async function optionalCollection<K extends string>(name: K, directory: string = name): Promise<SectionCollection<K>> {
  const load = entries[`./modules/${directory}/collection.ts`];
  if (load) {
    try {
      const section = await load();
      if (!section.default || !('loader' in section.default) || !section.default.loader) {
        throw new Error('Expected a default content collection with a loader.');
      }
      section.copyFiles?.forEach(file => copyFiles.add(file));
      return section.default as SectionCollection<K>;
    } catch (error) {
      console.error(`[${name}] Could not load collection.ts: ${error instanceof Error ? error.message : error}`);
    }
  }
  return empty as SectionCollection<K>;
}

const sections = {
  bio: await optionalCollection('bio', 'about'),
  research: await optionalCollection('research'),
  projects: await optionalCollection('projects'),
  robots: await optionalCollection('robots'),
};

const rootConfig = spawnSync('git', ['config', '--local', '--get', 'homepage.projectRoot'], { encoding: 'utf8' });
const projectRoot = rootConfig.status === 0 ? rootConfig.stdout.trim() : '';
const copyLoader: Loader = copyFiles.size
  ? markdownFiles({
      base: projectRoot ? pathToFileURL(join(projectRoot, '主页文案') + '/') : './src/content/copy',
      pattern: [...copyFiles],
      generateId: ({ entry }) => entry.replace(/\.md$/, '').toLowerCase(),
    })
  : {
      name: 'empty-homepage-copy',
      async load({ store }) {
        store.clear();
      },
    };

export const collections = { ...sections, copy: defineCollection({ loader: copyLoader }) };
