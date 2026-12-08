// Sólo lectura: avíos del catálogo que tocan los tickets de Geris y Polibot (8-dic).
//   npx tsx --env-file=.env prisma/leer-avios-tickets-8dic.ts
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
async function main() {
  console.log('avíos en catálogo:', await prisma.etiquetaCatalogo.count(), '· escandallos:', await prisma.escandallo.count());
  const a = await prisma.etiquetaCatalogo.findMany({
    where: { OR: [...['cord', 'punter', 'matriz', 'hilo', 'cinta', 'tote', 'manija'].map((q) => ({ nombre: { contains: q, mode: 'insensitive' as const } })), { updatedAt: { gte: new Date('2026-12-01') } }] },
    include: { proveedor: { select: { nombre: true } }, movimientos: true },
    orderBy: { createdAt: 'asc' },
  });
  for (const x of a) console.log(`${x.id} | ${x.nombre} | cat ${x.categoria} | ${x.unidad} | ${x.marca} | $${x.precio} | stock ${x.stock} | prov ${x.proveedor?.nombre ?? '-'} | activo ${x.activo} | ${x.createdAt.toISOString().slice(0, 10)} | movs ${x.movimientos.length}`);
  const esc = await prisma.escandallo.findMany({ where: { OR: [...['tote', 'bermuda', 'BER', 'TOT', 'BAG'].flatMap((q) => [{ nombre: { contains: q, mode: 'insensitive' as const } }, { sku: { contains: q, mode: 'insensitive' as const } }, { nombreComercial: { contains: q, mode: 'insensitive' as const } }]), { updatedAt: { gte: new Date('2026-12-04') } }] }, select: { id: true, nombre: true, sku: true, marca: true, updatedAt: true, datos: true } });
  for (const e of esc) {
    const d = e.datos ? JSON.parse(e.datos) : {};
    const av = JSON.stringify(d).match(/"[^"]*(?:ord|unter|atriz|ilo|inta)[^"]*"\s*[,:][^}]{0,160}/gi) ?? [];
    console.log(`\n${e.nombre} | ${e.sku} | ${e.marca} | ${e.updatedAt.toISOString().slice(0, 10)}\n  ${av.slice(0, 8).join('\n  ')}`);
  }
}
main().finally(() => prisma.$disconnect());
