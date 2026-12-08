// Sólo lectura: lista los tickets de compra subidos en foto.
//   npx tsx --env-file=.env prisma/leer-tickets.ts
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
async function main() {
  const ts = await p.ticketCompra.findMany({ orderBy: { creadoAt: 'asc' } });
  for (const t of ts) console.log(JSON.stringify({ ...t, total: t.total?.toString() ?? null }, null, 1));
  console.log('total tickets:', ts.length);
}
main().finally(() => p.$disconnect());
