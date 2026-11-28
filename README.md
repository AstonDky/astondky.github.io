# Keyan Dong

[Academic homepage](https://astondky.github.io/)

The site is built with Astro. Project entries and robot albums are in `src/content/projects/` and `src/content/robots/`. The About, Research, R1 and R2 texts are in `src/content/copy/`. Images, videos and downloadable reports are in `public/`.

Use Node.js 24 and pnpm 10 to preview and check changes locally.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm run check
```

GitHub Actions builds and deploys the site to GitHub Pages when changes reach the main branch. The Astro template is adapted from [academic-portfolio-astro](https://github.com/rubzip/academic-portfolio-astro). Third-party notices are in `public/licenses/`.
