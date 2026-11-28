import { defineCollection, z } from 'astro:content';
import { markdownFiles } from '../../lib/markdown-files';

export const copyFiles = ['About.md'];
const bio = defineCollection({
  loader: markdownFiles({ pattern: 'bio.md', base: './src/content' }),
  schema: z.object({
    name: z.string(), avatar: z.string(), copy: z.string().optional(),
    shortBio: z.string().optional(), institution: z.string().optional(),
    email: z.string().email().optional(),
    links: z.array(z.object({ label: z.string(), href: z.string(), icon: z.string().optional() })).default([]),
  }),
});

declare module '../../lib/collection-schema' {
  interface ModuleCollections { bio: typeof bio }
}
export default bio;
