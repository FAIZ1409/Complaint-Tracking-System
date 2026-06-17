/**
 * Prisma client singleton.
 * Run `npx prisma generate` once after setting DATABASE_URL.
 */
import logger from './logger';
import { config } from './env';

// Dynamic require so TS does not complain before prisma generate runs
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let PrismaClient: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
  PrismaClient = require('@prisma/client').PrismaClient;
} catch {
  logger.warn('Prisma client not yet generated — run: npx prisma generate');
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DB = any;

declare global {
  // eslint-disable-next-line no-var
  var __prisma: DB | undefined;
}

const createPrismaClient = (): DB => {
  if (!PrismaClient) throw new Error('Run: npx prisma generate');
  return new PrismaClient({
    log: config.server.isDev
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ]
      : [{ emit: 'event', level: 'error' }],
    errorFormat: config.server.isDev ? 'pretty' : 'minimal',
  });
};

export const prisma: DB = globalThis.__prisma ?? createPrismaClient();

if (config.server.isDev) {
  globalThis.__prisma = prisma;
  // Log slow queries
  prisma.$on?.('query', (e: { query: string; duration: number }) => {
    if (e.duration > 200) {
      logger.warn({ msg: 'Slow query', durationMs: e.duration });
    }
  });
}

process.on('beforeExit', async () => {
  await prisma.$disconnect?.();
  logger.info('Prisma disconnected');
});

export default prisma;