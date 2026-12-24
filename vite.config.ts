import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {ARTICLES_DIR, loadArticles, toMeta} from './scripts/articles.ts';

// Exposes article metadata (no bodies) to the app as `virtual:articles`.
const articlesPlugin = (): Plugin => {
  const id = 'virtual:articles';
  const resolvedId = '\0' + id;
  let isBuild = false;
  return {
    name: 'articles-metadata',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    resolveId: (source) => (source === id ? resolvedId : undefined),
    load(loadId) {
      if (loadId !== resolvedId) return;
      // Drafts show in dev so they can be previewed; builds follow INCLUDE_DRAFTS.
      const withDrafts = !isBuild || process.env.INCLUDE_DRAFTS === '1';
      const meta = loadArticles(withDrafts).map(toMeta);
      return `export default ${JSON.stringify(meta)};`;
    },
    // Watching the folder through addWatchFile breaks the dev server (Vite tries to import it),
    // so in dev we watch it here and reload the page when an article is added, changed or removed.
    configureServer(server) {
      server.watcher.add(ARTICLES_DIR);
      const reload = (file: string) => {
        if (!file.startsWith(ARTICLES_DIR)) return;
        const mod = server.moduleGraph.getModuleById(resolvedId);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({type: 'full-reload'});
      };
      server.watcher.on('add', reload);
      server.watcher.on('change', reload);
      server.watcher.on('unlink', reload);
    },
  };
};

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), articlesPlugin()],
    define: {
      __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
  };
});
