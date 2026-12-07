import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev:ui` serves the UI alone and forwards /api to a running `npm run dev`.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8788' } },
});
