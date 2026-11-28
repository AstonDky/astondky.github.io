import { defineCollection, z } from 'astro:content';
import { entry } from '../../lib/collection-schema';
import { markdownFiles } from '../../lib/markdown-files';

const projects = defineCollection({
  loader: markdownFiles({ pattern: '*.md', base: './src/content/projects' }),
  schema: entry.extend({
    imageAlt: z.string().optional(), video: z.string().optional(), animation: z.string().optional(),
    instructor: z.object({ name: z.string(), href: z.string().url() }).optional(),
  }),
});

declare module '../../lib/collection-schema' {
  interface ModuleCollections { projects: typeof projects }
}
export default projects;
