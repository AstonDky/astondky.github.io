import { defineCollection, z } from 'astro:content';
import { entry } from '../../lib/collection-schema';
import { markdownFiles } from '../../lib/markdown-files';

export const copyFiles = ['Research.md'];
const research = defineCollection({
  loader: markdownFiles({ pattern: '*.md', base: './src/content/research' }),
  schema: entry.extend({
    video: z.object({ mp4: z.string(), webm: z.string().optional(), poster: z.string() }).optional(),
  }),
});

declare module '../../lib/collection-schema' {
  interface ModuleCollections { research: typeof research }
}
export default research;
