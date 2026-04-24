import { defineConfig } from 'vite';

// For GitHub Pages under https://<user>.github.io/<repo>/, set
//   GASCIILAXY_BASE=/<repo>/   when building.
// Local dev keeps the default '/'.
export default defineConfig({
  base: process.env.GASCIILAXY_BASE ?? '/',
});
