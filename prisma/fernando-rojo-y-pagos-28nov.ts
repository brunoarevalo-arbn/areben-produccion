// Bruno 29-nov:
//   1. El pago de Mario ($70.000) «fue efectivo y fue ayer» ⇒ fecha 28-nov, medio efectivo.
//   2. «valida el rojo»: STU-REM-ROJ-001 (Fernando, 67 × $450 = $30.150), como validar-corte.
//   3. «carga un pago de ayer, le pagué 40mil» a Fernando ⇒ pago A CUENTA (sin ítems) del 28-nov. Medio: ¿?
//   npx tsx --env-file=.env prisma/fernando-rojo-y-pagos-28nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { cantidadCortada } from '../lib/produccion/cantidades';
import { CORTE_COBRABLE } from '../lib/produccion/cuenta-cortador';
const APLICAR = process.argv.includes('--aplicar');
const AYER = new Date('2026-11-28T12:00:00Z');
(async () => {
  const fer = await prisma.cortador.findFirst({ where: { nombre: 'Fernando' } });
  const mario = await prisma.cortador.findFirst({ where: { nombre: 'Mario' } });
  if (!fer || !mario) throw new Error('sin Fernando o Mario');
  const pm = await prisma.pagoCorte.findMany({ where: { cortadorId: mario.id } });
  if (pm.length !== 1 || Number(pm[0].montoTotal) !== 70_000) throw new Error('el pago de Mario no es el esperado');
  const rojo = await prisma.ordenProduccion.findUnique({ where: { sku: 'STU-REM-ROJ-001' } });
  const fd = rojo?.fichaCorteData as Record<string, unknown> | null;
  if (!rojo || rojo.cortadorId !== fer.id || rojo.corteEstado !== 'cargado' || Number(rojo.costoCorte) !== 0 || rojo.pagoCorteId || fd?.modoCosto !== 'unidad')
    throw new Error('STU-REM-ROJ-001: estado inesperado');
  const totalRojo = Number(fd.costoCorte) * cantidadCortada(rojo);
  if (totalRojo !== 30_150) throw new Error(`rojo: esperaba $30.150 y da $${totalRojo}`);
  if (await prisma.pagoCorte.findFirst({ where: { cortadorId: fer.id, montoTotal: 40_000, fecha: { gte: new Date('2026-11-28T00:00:00Z') } } }))
    throw new Error('ya hay un pago de $40.000 de Fernando desde el 28-nov');
  const saldo = async () => {
    const c = await prisma.ordenProduccion.aggregate({ where: { cortadorId: fer.id, ...CORTE_COBRABLE }, _sum: { costoCorte: true } });
    const m = await prisma.corteMuestra.aggregate({ where: { cortadorId: fer.id, estado: 'validado' }, _sum: { valor: true } });
    const p = await prisma.pagoCorte.aggregate({ where: { cortadorId: fer.id }, _sum: { montoTotal: true } });
    return Number(c._sum.costoCorte ?? 0) + Number(m._sum.valor ?? 0) - Number(p._sum.montoTotal ?? 0);
  };
  console.log(`  Mario: pago $70.000 → fecha 28-nov, efectivo`);
  console.log(`  Fernando: rojo 67 × $450 = $${totalRojo} a validar · pago a cuenta $40.000 del 28-nov · saldo antes $${await saldo()}`);
  if (!APLICAR) { console.log('ENSAYO: nada escrito.'); await prisma.$disconnect(); return; }
  await prisma.$transaction(async (tx) => {
    await tx.pagoCorte.update({ where: { id: pm[0].id }, data: { fecha: AYER,
      notas: 'Boxy 27-nov (5 cortes, 140 u × $500). Pagado en EFECTIVO el 28-nov (Bruno 29-nov).' } });
    await tx.ordenProduccion.update({ where: { id: rojo.id }, data: { costoCorte: new Prisma.Decimal(totalRojo), corteEstado: 'validado' } });
    await tx.pagoCorte.create({ data: { fecha: AYER, beneficiario: fer.nombre, montoTotal: new Prisma.Decimal(40_000), cortadorId: fer.id,
      notas: 'Pago a cuenta del 28-nov (Bruno 29-nov: «le pagué 40mil»). Medio ¿?', creadoPor: 'Bruno Arevalo' } });
  });
  const re = await prisma.pagoCorte.findMany({ where: { cortadorId: { in: [fer.id, mario.id] }, fecha: { gte: new Date('2026-11-28T00:00:00Z') } } });
  for (const p of re) console.log(`  ✅ pago ${p.beneficiario} ${p.fecha.toISOString().slice(0, 10)} $${Number(p.montoTotal)} · ${p.notas}`);
  const r2 = await prisma.ordenProduccion.findUnique({ where: { id: rojo.id } });
  console.log(`  ✅ ${r2!.sku} ${r2!.corteEstado} $${Number(r2!.costoCorte)} · saldo Fernando después $${await saldo()}`);
  await prisma.$disconnect();
})();
