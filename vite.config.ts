import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Empreinte (8 caractères) du contenu de chaque fichier de public/assets. Le module « virtual:empreintes-assets »
 * la donne au code (src/assets.ts), et les url('/assets/…') du CSS la reçoivent ici. Les fichiers de public/ ne sont
 * pas renommés par Vite : sans cela, après une mise en ligne, un navigateur pouvait garder une ancienne planche
 * avec le nouveau code (le Lumen remplacé par des distributeurs, par exemple).
 */
function empreintesAssets(): Plugin {
  const ID = 'virtual:empreintes-assets';
  const RESOLU = '\0' + ID;
  let table: Record<string, string> | null = null;
  const empreintes = () => {
    if (table) return table;
    table = {};
    const parcourir = (dossier: string) => {
      for (const e of readdirSync(dossier, { withFileTypes: true })) {
        const chemin = join(dossier, e.name);
        if (e.isDirectory()) parcourir(chemin);
        else table![relative('public', chemin).split(sep).join('/')] = createHash('sha1').update(readFileSync(chemin)).digest('hex').slice(0, 8);
      }
    };
    parcourir(join('public', 'assets'));
    return table;
  };
  return {
    name: 'empreintes-assets',
    enforce: 'pre',
    resolveId: (id) => (id === ID ? RESOLU : null),
    load: (id) => (id === RESOLU ? `export default ${JSON.stringify(empreintes())};` : null),
    transformIndexHtml: (html) => html.replace(/(href|src)="(assets\/[^"?#]+)"/g, (tout, attribut: string, chemin: string) => {
      const h = empreintes()[chemin];
      return h ? `${attribut}="${chemin}?v=${h}"` : tout;
    }),
    transform(code, id) {
      if (!/\.css($|\?)/.test(id)) return null;
      return code.replace(/url\((['"]?)\/(assets\/[^'")?#]+)\1\)/g, (tout, guillemet: string, chemin: string) => {
        const h = empreintes()[chemin];
        return h ? `url(${guillemet}/${chemin}?v=${h}${guillemet})` : tout;
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [empreintesAssets()],
  server: { host: '127.0.0.1', port: 5173 },
  build: { chunkSizeWarningLimit: 2000 },
});
