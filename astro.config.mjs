// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://ayushmadhvani.pages.dev',
  // Lets a temporary share link (Cloudflare quick tunnel) reach the local preview server.
  vite: { preview: { allowedHosts: ['.trycloudflare.com'] } },
});
