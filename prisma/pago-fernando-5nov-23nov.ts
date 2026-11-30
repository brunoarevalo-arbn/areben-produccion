// Bruno 23-nov: faltaba en el sistema la transferencia a Fernando del 5-nov (Banco Santa Fe, $157.500, op 160251cebf…),
// «que saldó cortes de antes». Se carga como pago A CUENTA (sin ítems), como lo hace POST /api/produccion/pagos-cortes.
//   npx tsx --env-file=.env prisma/pago-fernando-5nov-23nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { CORTE_COBRABLE } from '../lib/produccion/cuenta-cortador';
const APLICAR = process.argv.includes('--aplicar');
(async () => {
  const fer = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true } });
  if (!fer) throw new Error('sin Fernando');
  const ya = await prisma.pagoCorte.findFirst({ where: { cortadorId: fer.id, montoTotal: 157_500 } });
  if (ya) throw new Error(`ya hay un pago de $157.500 (${ya.fecha.toISOString().slice(0, 10)})`);
  const saldo = async () => {
    const c = await prisma.ordenProduccion.aggregate({ where: { cortadorId: fer.id, ...CORTE_COBRABLE }, _sum: { costoCorte: true } });
    const m = await prisma.corteMuestra.aggregate({ where: { cortadorId: fer.id, estado: 'validado' }, _sum: { valor: true } });
    const p = await prisma.pagoCorte.aggregate({ where: { cortadorId: fer.id }, _sum: { montoTotal: true } });
    return Number(c._sum.costoCorte ?? 0) + Number(m._sum.valor ?? 0) - Number(p._sum.montoTotal ?? 0);
  };
  console.log(`  saldo antes: $${await saldo()}`);
  if (!APLICAR) { console.log('ENSAYO: nada escrito.'); return; }
  const p = await prisma.pagoCorte.create({ data: {
    fecha: new Date('2026-11-05T00:00:00Z'), beneficiario: fer.nombre, montoTotal: new Prisma.Decimal(157_500), cortadorId: fer.id,
    notas: 'transferencia Banco Santa Fe 05/11 20:25, op 160251cebf4d4ab5a6985c406c646226 — saldó cortes anteriores (cargado 23-nov)',
    creadoPor: 'Bruno Arevalo' } });
  const re = await prisma.pagoCorte.findUnique({ where: { id: p.id } });
  console.log(`  ✅ pago ${re!.fecha.toISOString().slice(0, 10)} $${Number(re!.montoTotal)} · saldo después: $${await saldo()}`);
  await prisma.$disconnect();
})();
