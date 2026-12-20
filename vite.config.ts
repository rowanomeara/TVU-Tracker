/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

// Domain tests assert Sydney wall-clock behaviour (AEDT/AEST rollovers).
if (process.env.VITEST) process.env.TZ = 'Australia/Sydney';

/**
 * Stamps the hand-written service worker after the bundle is written:
 * a build id (so every deploy gets a fresh versioned cache) and the list of
 * emitted files (so the app works offline after the very first visit).
 */
function stampServiceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'stamp-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const swPath = join(outDir, 'sw.js');
      let source: string;
      try {
        source = readFileSync(swPath, 'utf8');
      } catch {
        return;
      }
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          if (statSync(full).isDirectory()) walk(full);
          else files.push(relative(outDir, full).split('\\').join('/'));
        }
      };
      walk(outDir);
      const precache = files
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.split('/').some((p) => p.startsWith('.')))
        .sort();
      const hash = createHash('sha1');
      for (const f of precache) hash.update(f).update(readFileSync(join(outDir, f)));
      const buildId = hash.digest('hex').slice(0, 10);
      const stamped = source
        .replace("'__BUILD_ID__'", JSON.stringify(buildId))
        .replace("['__PRECACHE__']", JSON.stringify(['./', ...precache.map((f) => `./${f}`)]));
      writeFileSync(swPath, stamped);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), stampServiceWorker()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
  },
  server: { host: true },
  preview: { host: true },
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.{test,spec}.ts', 'src/**/*.{test,spec}.ts'],
    env: { TZ: 'Australia/Sydney' },
  },
});
