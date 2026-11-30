import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Windows can briefly lock a folder mid-save (EBUSY); log it instead of crashing the dev server. */
const survivableWatcher: Plugin = {
  name: 'survivable-watcher',
  configureServer(server) {
    server.watcher.on('error', (err) => server.config.logger.warn(`[watcher] ${String(err)}`));
  },
};

export default defineConfig({
  // Relative paths: the built game works from any folder (GitHub Pages /<repo>/, Netlify, a phone app).
  base: './',
  plugins: [react(), tailwindcss(), survivableWatcher],
  server: {
    // Polling avoids EBUSY watcher crashes on Windows when files are locked mid-save.
    watch: { usePolling: true, interval: 250 },
  },
});
