// Imported first by testHelpers.ts so it runs before utils/prisma.ts is evaluated.
// An empty (but defined) DATABASE_URL guarantees controller tests can never reach a
// real database, and stops Prisma's .env loader from filling it in.
process.env.DATABASE_URL = ''

export {}
