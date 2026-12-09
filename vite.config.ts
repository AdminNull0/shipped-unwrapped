import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import netlify from '@netlify/vite-plugin';

export default defineConfig({
  plugins: [react(), netlify()],
  // assetsInlineLimit 0 keeps fonts as files so the strict CSP (font-src 'self') never sees data: URIs.
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0 },
});
