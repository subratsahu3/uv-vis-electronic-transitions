import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/uv-vis-electronic-transitions/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
