import { defineConfig } from 'vite';

// base: './' 讓 build 出來的 dist 可以直接丟到任何靜態網站（例如 GitHub Pages、itch.io）
export default defineConfig({
  base: './',
  server: { host: true },
});
