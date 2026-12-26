import { defineConfig } from 'vite';
import { renameSync } from 'node:fs';

// La page d'essai : le jeu sur une partie à part (« npm run essais:build », dossier dist-essais). Le site public n'en sait rien :
// il se construit toujours avec vite.config.ts, qui n'a que index.html pour entrée.
const EMPREINTES = 'virtual:empreintes-assets';
export default defineConfig({
  base: './',
  plugins: [{
    name: 'essais',
    resolveId: (id) => (id === EMPREINTES ? '\0' + EMPREINTES : null),
    load: (id) => (id === '\0' + EMPREINTES ? 'export default {};' : null),
    closeBundle: () => renameSync('dist-essais/essais.html', 'dist-essais/index.html'),
  }],
  build: { outDir: 'dist-essais', chunkSizeWarningLimit: 2000, rollupOptions: { input: 'essais.html' } },
});
