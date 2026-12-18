import { defineConfig } from 'vite';
import content from './vite-plugin-content.js';

export default defineConfig({
  plugins: [content()]
});
