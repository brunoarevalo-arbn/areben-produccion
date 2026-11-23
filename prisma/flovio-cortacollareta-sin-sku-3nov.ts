// FLOVIO (3-nov): el cortacollareta del 30-oct 12:40 quedó sin SKU, con detalle «Bikinis flores».
// Va justo antes de la collareta de FLOVIO Lote 1, y FLOVIO es la única OP con envivado y sin
// cortacollareta ⇒ se le asigna. Sólo cambia sku, parte y lote de ESE registro; minutos y horarios quedan.
//
//   npx tsx --env-file=.env prisma/flovio-cortacollareta-sin-sku-3nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/flovio-cortacollareta-sin-sku-3nov.ts --aplicar
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');

async function main() {
  const filas = await p.tiemposProduccion.findMany({
    where: { fecha: '2026-10-30', usuario: 'Marisol', sku: null, maquina: 'Cortacollareta', detalle: 'Bikinis flores' },
  });
  if (filas.length !== 1) throw new Error(`esperaba 1 registro, hay ${filas.length}`);
  const r = filas[0];
  if (!r.horaInicio?.startsWith('12:40:41')) throw new Error(`hora inesperada: ${r.horaInicio}`);
  if (Math.abs(r.minutosNetos - 25.2) > 0.1) throw new Error(`minutos inesperados: ${r.minutosNetos}`);

  const orden = await p.ordenProduccion.findFirstOrThrow({ where: { sku: 'ZAT-BIK-FLOVIO-001' }, include: { lotesPlanificados: true } });
  if (!orden.lotesPlanificados.some((l) => l.numero === 1)) throw new Error('FLOVIO no tiene Lote 1');

  console.log(`${r.id} | ${r.fecha} ${r.horaInicio}-${r.horaFin} | ${r.minutosNetos} min | sin SKU → ZAT-BIK-FLOVIO-001, Compartido, Lote 1`);
  if (!aplicar) { console.log('ENSAYO: no se escribió nada'); return; }
  await p.tiemposProduccion.update({ where: { id: r.id }, data: { sku: 'ZAT-BIK-FLOVIO-001', parte: 'Compartido', lote: 1 } });
  const x = await p.tiemposProduccion.findUniqueOrThrow({ where: { id: r.id } });
  console.log('RELEÍDO', x.sku, x.parte, `L${x.lote}`, x.minutosNetos, x.horaInicio, x.horaFin);
}
main().finally(() => p.$disconnect());
