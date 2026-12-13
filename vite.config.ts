import dns from 'node:dns'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { visualizer } from 'rollup-plugin-visualizer'
import { defineConfig, type PluginOption } from 'vite'

// Force IPv4 first to eliminate 5-10s Windows IPv6 DNS stall
dns.setDefaultResultOrder('ipv4first')

function devApiFallbackPlugin() {
  return {
    name: 'dev-api-fallback',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: any) => {
        if (req.url === '/api/status' || req.url?.startsWith('/api/status?')) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, localOnly: true, uptimeSeconds: 0, aiConfigured: false }));
          return;
        }
        next();
      });
    },
  };
}

/**
 * Emits dist/asset-manifest.json listing every built JS/CSS asset so the app can warm the
 * Service Worker runtime cache on the first online visit (lazy chunks then work offline).
 */
function assetManifestPlugin(): PluginOption {
  return {
    name: 'midmar-asset-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter((f) => f.startsWith('assets/') && /\.(js|css)$/.test(f))
        .sort();
      this.emitFile({
        type: 'asset',
        fileName: 'asset-manifest.json',
        source: JSON.stringify({ assets }),
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isAnalyze = process.env.ANALYZE === '1' || mode === 'analyze';
  const plugins: PluginOption[] = [
    react(),
    tailwindcss(),
    devApiFallbackPlugin(),
    assetManifestPlugin(),
  ];

  if (isAnalyze) {
    plugins.push(
      visualizer({
        filename: 'stats.html',
        open: false,
        gzipSize: true,
        brotliSize: true,
      }) as PluginOption,
    );
  }

  return {
    base: './',
    plugins,
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'framer-motion',
      'lucide-react',
      'dexie',
      'dexie-react-hooks',
      'canvas-confetti',
      'clsx',
      'tailwind-merge',
    ],
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (/node_modules[\/\\](react|react-dom|scheduler)[\/\\]/i.test(id)) {
            return 'vendor-react';
          }
          if (/node_modules[\/\\](framer-motion|motion-dom|motion-utils)[\/\\]/i.test(id)) {
            return 'vendor-motion';
          }
          if (/node_modules[\/\\](dexie|dexie-react-hooks)[\/\\]/i.test(id)) {
            return 'vendor-db';
          }
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
  };
})
