// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://ayushmadhvani.pages.dev',
  // work/dune.html, served by Cloudflare Pages at /work/dune with no trailing-slash redirect.
  build: { format: 'file' },
  // Lets a temporary share link (Cloudflare quick tunnel) reach the local preview server.
  vite: { preview: { allowedHosts: ['.trycloudflare.com'] } },
});
