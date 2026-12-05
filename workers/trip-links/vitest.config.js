// The tests run inside workerd (Cloudflare's own runtime, locally) with a fresh local D1 database for every test file.
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

const migrations = await readD1Migrations('./migrations');

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: { bindings: { TEST_MIGRATIONS: migrations, IP_SALT: 'test-salt' } },
    }),
  ],
  test: { setupFiles: ['./test/setup.js'] },
});
