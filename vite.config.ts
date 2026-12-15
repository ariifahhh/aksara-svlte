import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-node';
import process from 'node:process';

export default defineConfig({
  plugins: [sveltekit({ adapter: adapter(), paths: process.env.AKSARA_ORIGIN ? { origin: process.env.AKSARA_ORIGIN } : {} })],
  server: { port: 5173, strictPort: true }
});
