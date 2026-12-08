// Sólo lectura: ¿ya están cargadas como compra o gasto las facturas de los tickets del 8-dic?
//   npx tsx --env-file=.env prisma/leer-duplicados-tickets-8dic.ts
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
async function main() {
  const nums = ['82492', '82495', '17835', '82075'];
  const or = nums.map((n) => ({ numeroFactura: { contains: n } }));
  console.log('compras:', await p.compra.findMany({ where: { OR: or }, select: { id: true, numeroFactura: true, totalBruto: true, fecha: true } }));
  console.log('gastos:', await p.gasto.findMany({ where: { OR: [...or, ...['cinta', 'cord', 'punter', 'matriz', 'hilo'].map((q) => ({ concepto: { contains: q, mode: 'insensitive' as const } }))] }, select: { id: true, numeroFactura: true, monto: true, fecha: true, concepto: true, categoria: true, proveedorId: true } }));
  const cat = await p.etiquetaCatalogo.findMany({ select: { id: true, nombre: true, categoria: true, unidad: true, marca: true, precio: true, stock: true, proveedorId: true } });
  for (const x of cat) console.log(`${x.id} | ${x.nombre} | ${x.categoria} | ${x.unidad} | ${x.marca} | $${x.precio} | stock ${x.stock}`);
}
main().finally(() => p.$disconnect());
