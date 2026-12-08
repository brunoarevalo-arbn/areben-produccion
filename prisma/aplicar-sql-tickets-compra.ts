// Aplica prisma/sql/2026-12-08-tickets-compra.sql (sólo crea 1 tabla nueva, idempotente) y relee.
//   npx tsx --env-file=.env prisma/aplicar-sql-tickets-compra.ts
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
async function main() {
  console.log('base:', (process.env.DIRECT_URL || process.env.DATABASE_URL || '').split('@')[1]?.split('/')[0]);
  const stmts = readFileSync('prisma/sql/2026-12-08-tickets-compra.sql', 'utf8').replace(/^--.*$/gm, '').split(';').map((s) => s.trim()).filter((s) => /^CREATE/.test(s));
  await p.$transaction(async (tx) => { for (const s of stmts) await tx.$executeRawUnsafe(s); });
  console.log(await p.$queryRawUnsafe(`SELECT column_name, data_type FROM information_schema.columns
    WHERE table_name = 'tickets_compra' ORDER BY ordinal_position`));
  console.log('tickets:', await p.ticketCompra.count());
}
main().finally(() => p.$disconnect());
