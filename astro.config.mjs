// @ts-check
import { defineConfig } from 'astro/config';
import { existsSync } from 'node:fs';
import { HOME_SECTIONS } from './src/config/navigation.mjs';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';


import tailwindcss from '@tailwindcss/vite';

// Page and entry headings are rendered by the layout, from the same source title.
function remarkRemoveTitle() {
  return (tree) => {
    if (tree.children[0]?.type === 'heading' && tree.children[0]?.depth === 1) tree.children.shift();
  };
}

// https://astro.build/config
export default defineConfig({
  integrations: [{
    name: 'homepage-module-pages',
    hooks: {
      'astro:config:setup'({ config, injectRoute }) {
        for (const { id } of HOME_SECTIONS) {
          const entrypoint = `./src/modules/${id}/pages/[id].astro`;
          if (existsSync(new URL(entrypoint, config.root))) {
            injectRoute({ pattern: `/${id}/[id]`, entrypoint });
          }
        }
      },
    },
  }],
  markdown: {
    remarkPlugins: [remarkMath, remarkRemoveTitle],
    rehypePlugins: [rehypeKatex],
  },
  build: {
    inlineStylesheets: 'always'
  },
  vite: {
    plugins: [tailwindcss()],
    server: {
      // Section errors are shown in place. Keep unpublished builds out of the dev watcher.
      hmr: { overlay: false },
      watch: { ignored: ['**/.astro/build-*', '**/.astro/build-*/**', '**/dist/**'] },
    },
  },
  site: 'https://astondky.github.io',
  base: '/',

});
