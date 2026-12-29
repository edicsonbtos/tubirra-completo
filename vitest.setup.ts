// Runs before any test module is imported, so required env vars exist
// before api/lib/env.ts is evaluated.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-for-vitest-only";
process.env.DATABASE_URL = "file::memory:";
