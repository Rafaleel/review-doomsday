import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// No GitHub Pages (página de projeto) definir SITE=https://<user>.github.io e BASE=/<repo>
export default defineConfig({
  site: process.env.SITE,
  base: process.env.BASE ?? '/',
  vite: { plugins: [tailwindcss()] },
});
