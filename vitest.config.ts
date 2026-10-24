import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * **Les tests de `lib/__tests__` qui ont besoin d'un navigateur** (0.10.10) :
 * ils gardent jsdom. Les autres tournent en Node — jsdom, monté fichier par
 * fichier, coûtait plus de cinq minutes cumulées à la suite. Un test neuf de
 * `lib/` qui échoue sur `document is not defined` ou `window is not defined`
 * s'ajoute ici.
 */
const DOM_DANS_LIB = new Set([
  'clear-cached-data.test.ts',
  'deep-links.test.ts',
  'email-body-selection.test.ts',
  'email-composer-utils.test.ts',
  'email-fit-width.test.ts',
  'email-link-targets.integration.test.ts',
  'email-math.test.ts',
  'email-sanitization.test.ts',
  'favicon-badge.test.ts',
  'file-preview.test.ts',
  'host-theme.test.ts',
  'html-to-text.test.ts',
  'keyboard.test.ts',
  'lms-execution.test.ts',
  'lms-rendu-markdown.test.ts',
  'plugin-sandbox-loader.test.ts',
  'plugin-sandbox-runtime-host-gate.test.ts',
  'plugin-slot.test.tsx',
  'plugin-storage-scope.test.ts',
  'plugin-store.test.ts',
  'plugin-upload-progress.test.ts',
  'protocol-handlers.test.ts',
  'quote-collapse.test.ts',
  'session-channel.test.ts',
  'sign-out-cleanup.test.ts',
  'signature-utils.test.ts',
  'template-sync.test.ts',
  'template-utils.test.ts',
  'theme-color-meta.test.ts',
  'theme-loader.test.ts',
  'web-push.test.ts',
]);

const LIB = 'lib/__tests__';
const libEnDom = [...DOM_DANS_LIB].map((f) => `${LIB}/${f}`);

// integration/** is the dockerized Playwright suite (run via
// `npm run test:integration`); examples/** is untracked sample code; and
// repos/** holds sibling checkouts with their own runners. node_modules
// must be globbed at any depth or the nested repos/*/node_modules trees
// get collected too.
const EXCLUS = ['e2e/**', 'integration/**', 'examples/**', 'repos/**', '**/node_modules/**', '.next/**'];

export default defineConfig({
  plugins: [react()],
  // Les tests ne composent pas les styles : sans cela, `--changed` qui suit
  // un import jusqu'à une feuille de style charge la configuration PostCSS
  // de Tailwind, que vitest ne sait pas lire (0.10.10, lot 3).
  css: { postcss: { plugins: [] } },
  test: {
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
    exclude: EXCLUS,
    // Des motifs, non des listes de fichiers : `--changed` qui ne trouve rien
    // les affiche, et la bascule les lit (0.10.10, lot 3).
    projects: [
      { extends: true, test: { name: 'node', environment: 'node', include: [`${LIB}/*.test.ts?(x)`], exclude: [...EXCLUS, ...libEnDom] } },
      { extends: true, test: { name: 'dom', environment: 'jsdom', include: ['**/*.{test,spec}.?(c|m)[jt]s?(x)'], exclude: [...EXCLUS, `${LIB}/*.test.ts?(x)`] } },
      { extends: true, test: { name: 'dom-lib', environment: 'jsdom', include: libEnDom, exclude: EXCLUS } },
    ],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});
