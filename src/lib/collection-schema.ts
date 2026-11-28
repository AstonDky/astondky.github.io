import { z } from 'astro:content';

// Each installed module supplies its own collection type through declaration merging.
export interface ModuleCollections {}

export const entry = z.object({
  title: z.string(),
  order: z.number().default(0),
  description: z.string().optional(),
  image: z.string().optional(),
  copy: z.string().optional(),
  links: z.array(z.union([
    z.object({ label: z.string(), href: z.string(), githubStars: z.number().int().nonnegative().optional() }),
    z.object({ label: z.literal('Code'), href: z.undefined().optional() }),
  ])).default([]),
});
