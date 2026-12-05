// The tests run inside workerd (Cloudflare's own runtime, locally) with a fresh local D1 database for every test file.
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

const migrations = await readD1Migrations('./migrations');

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      // every binding the Worker reads is set here, so a local .dev.vars (wrangler dev) never changes what the tests see
      miniflare: { bindings: { TEST_MIGRATIONS: migrations, IP_SALT: 'test-salt', TURNSTILE_SECRET: 'test-secret', TURNSTILE_ANY_HOST: '0', KILL: '0', ALLOWED_ORIGINS: 'https://yizhouyu.dev' } },
    }),
  ],
  test: { setupFiles: ['./test/setup.js'] },
});
