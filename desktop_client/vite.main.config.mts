import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';

/**
 * Main process build. `FORTIS_API_BASE_URL` (from the shell or a `.env` file)
 * becomes the built-in default backend URL. The same variable set at runtime
 * overrides it, so one build can point at different backends.
 */
// https://vitejs.dev/config
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'FORTIS_');
  const defaultApiBaseUrl =
    process.env.FORTIS_API_BASE_URL ??
    env.FORTIS_API_BASE_URL ??
    'http://localhost:3000/api/v1';

  return {
    define: {
      __FORTIS_DEFAULT_API_BASE_URL__: JSON.stringify(defaultApiBaseUrl),
    },
    resolve: {
      alias: {
        '@shared': path.resolve(import.meta.dirname, 'src/types/shared'),
      },
    },
  };
});
