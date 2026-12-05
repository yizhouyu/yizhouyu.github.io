// Before the tests: build the tables, exactly as `wrangler d1 migrations apply` does in production.
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
