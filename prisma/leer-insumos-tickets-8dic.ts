// Sólo lectura: proveedores e insumos que tocan los tickets de Geris y Polibot (8-dic).
//   npx tsx --env-file=.env prisma/leer-insumos-tickets-8dic.ts
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
async function main() {
  console.log(await p.proveedor.findMany({ where: { OR: ['ger', 'poli'].map((q) => ({ nombre: { contains: q, mode: 'insensitive' as const } })) }, select: { id: true, nombre: true } }));
  const ins = await p.insumo.findMany({ where: { OR: ['cord', 'punter', 'matriz', 'hilo', 'cinta'].map((q) => ({ nombre: { contains: q, mode: 'insensitive' as const } })) } });
  for (const i of ins) console.log(JSON.stringify(i));
}
main().finally(() => p.$disconnect());
async function extra() {
  const g = await p.insumo.groupBy({ by: ['categoria'], _count: true });
  console.log(g);
  console.log((await p.insumo.findMany({ where: { NOT: { categoria: 'tela' } }, select: { nombre: true, categoria: true, unidadDefault: true }, take: 25 })).map((i) => `${i.categoria} | ${i.nombre} | ${i.unidadDefault}`).join('\n'));
  for (const id of ['cmqqq544x000104l5gsneq895', 'cmppii66c000004jotuc5nen6', 'cmppiia0i000104joo8nr0r81'])
    console.log(id, await p.compra.count({ where: { proveedorId: id } }), await p.gasto.count({ where: { proveedorId: id } }));
}
extra().finally(() => p.$disconnect());
