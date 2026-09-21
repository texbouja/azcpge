import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    // La suite compte plus de trois cents fichiers, exécutés en parallèle : à
    // 5 s (le défaut), un test purement asynchrone expire non parce qu'il est
    // faux mais parce que la machine est chargée. Constaté trois fois sur
    // `admin-auth-stalwart-access`, jamais reproductible seul — et la suite
    // est la porte de `bascule.sh`, donc un déploiement s'en trouvait refusé
    // sans raison. Élargir la limite n'affaiblit aucune assertion : elle ne
    // règle que la patience du harnais.
    testTimeout: 15_000,
    // integration/** is the dockerized Playwright suite (run via
    // `npm run test:integration`); examples/** is untracked sample code; and
    // repos/** holds sibling checkouts with their own runners. node_modules
    // must be globbed at any depth or the nested repos/*/node_modules trees
    // get collected too.
    exclude: ['e2e/**', 'integration/**', 'examples/**', 'repos/**', '**/node_modules/**', '.next/**'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});
