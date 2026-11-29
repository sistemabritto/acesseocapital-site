import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Páginas estáticas; só /api/lead roda como função (prerender = false).
export default defineConfig({
  site: 'https://acesseocapital.com.br',
  output: 'static',
  adapter: vercel(),
  trailingSlash: 'never',
  build: { format: 'file' },
});
