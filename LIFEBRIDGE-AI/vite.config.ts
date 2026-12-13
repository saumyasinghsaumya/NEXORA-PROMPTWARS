import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {fileURLToPath} from 'url';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  let buildOutputDir = path.resolve(projectRoot, 'dist');

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        configResolved(config) {
          buildOutputDir = path.resolve(config.root, config.build.outDir);
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const srcAssets = path.resolve(projectRoot, 'src/assets');
          const outputAssets = path.resolve(buildOutputDir, 'src/assets');
          if (fs.existsSync(buildOutputDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, outputAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': projectRoot,
      },
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks: (id: string) => {
            if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/') || id.includes('/node_modules/react-router')) {
              return 'vendor-react';
            }
            if (id.includes('/node_modules/i18next/') || id.includes('/node_modules/react-i18next/')) {
              return 'vendor-i18n';
            }
            if (id.includes('/node_modules/jspdf/')) {
              return 'vendor-jspdf';
            }
            if (id.includes('/node_modules/html2canvas/')) {
              return 'vendor-html2canvas';
            }
            if (id.includes('/node_modules/dompurify/')) {
              return 'vendor-purify';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
