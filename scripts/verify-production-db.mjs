import { existsSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databaseUrl = process.env.DATABASE_URL?.trim();
const nodeEnv = process.env.NODE_ENV || 'development';

function fail(message) {
  console.error(`Production DB check failed: ${message}`);
  process.exit(1);
}

if (!databaseUrl) {
  fail('DATABASE_URL must be set explicitly for release validation.');
}

if (databaseUrl.startsWith('file:')) {
  const rawPath = databaseUrl.slice('file:'.length);
  const resolvedPath = rawPath === ':memory:' || isAbsolute(rawPath) ? rawPath : resolve(repoRoot, rawPath);

  if (rawPath === ':memory:') {
    fail('SQLite :memory: databases are not valid for production.');
  }

  if (resolvedPath.startsWith(resolve(repoRoot, 'db'))) {
    fail('DATABASE_URL points at the repo-local db/ directory; use an external mounted volume for production.');
  }
}

if (nodeEnv === 'production' && process.env.AUTH_ALLOW_GUEST_SESSIONS === 'true') {
  fail('AUTH_ALLOW_GUEST_SESSIONS must not be true in production.');
}

if (!existsSync(resolve(repoRoot, 'prisma/schema.prisma'))) {
  fail('prisma/schema.prisma is missing.');
}

console.log('Production DB configuration check passed.');
