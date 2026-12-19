import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import content from './vite-plugin-content.js';
import panelDev from './vite-plugin-panel-dev.js';

const page = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  // Solo el panel (admin/) usa JSX. Preact con el JSX automático de esbuild.
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  optimizeDeps: { include: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/jsx-dev-runtime'] },
  build: {
    // Con dos entradas, Vite pondría el polyfill de modulepreload en un chunk compartido entre la página pública y el panel.
    // La página pública no usa import() dinámico ni modulepreload, así que no lo necesita.
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        main: page('./index.html'),
        admin: page('./admin/index.html'),
        preview: page('./admin/preview.html')
      }
    }
  },
  plugins: [content(), panelDev()]
});
