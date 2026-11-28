import { defineCollection, z } from 'astro:content';
import { entry } from '../../lib/collection-schema';
import { markdownFiles } from '../../lib/markdown-files';

export const copyFiles = ['R1.md', 'R2.md'];
const robots = defineCollection({
  loader: markdownFiles({ pattern: '*.md', base: './src/content/robots' }),
  schema: entry.extend({
    projectId: z.string().optional(),
    parts: z.array(z.object({ id: z.string(), copy: z.string(), cover: z.string() })).default([]),
    photos: z.array(z.object({
      id: z.string(), src: z.string(), alt: z.string(),
      width: z.number().int().positive(), height: z.number().int().positive(),
    })),
  }),
});

declare module '../../lib/collection-schema' {
  interface ModuleCollections { robots: typeof robots }
}
export default robots;
