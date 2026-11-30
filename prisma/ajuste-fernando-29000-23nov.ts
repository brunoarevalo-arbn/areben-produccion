// Bruno 23-nov: los $29.000 de diferencia en la cuenta de Fernando (cortes anteriores al 5-nov) son «diferencia a favor,
// queda para nosotros, a veces la cuenta no la hace bien» ⇒ AJUSTE (⛔ es plata que salió) para que la cuenta quede en
// lo que Fer pide hoy: $150.900. Va como PagoCorte a cuenta porque la cuenta corriente sólo resta pagos.
//   npx tsx --env-file=.env prisma/ajuste-fernando-29000-23nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { CORTE_COBRABLE } from '../lib/produccion/cuenta-cortador';
const APLICAR = process.argv.includes('--aplicar');
(async () => {
  const fer = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true } });
  if (!fer) throw new Error('sin Fernando');
  const saldo = async () => {
    const c = await prisma.ordenProduccion.aggregate({ where: { cortadorId: fer.id, ...CORTE_COBRABLE }, _sum: { costoCorte: true } });
    const m = await prisma.corteMuestra.aggregate({ where: { cortadorId: fer.id, estado: 'validado' }, _sum: { valor: true } });
    const p = await prisma.pagoCorte.aggregate({ where: { cortadorId: fer.id }, _sum: { montoTotal: true } });
    return Number(c._sum.costoCorte ?? 0) + Number(m._sum.valor ?? 0) - Number(p._sum.montoTotal ?? 0);
  };
  const antes = await saldo();
  console.log(`  saldo antes: $${antes}`);
  if (antes !== 179_900) throw new Error('esperaba $179.900');
  if (!APLICAR) { console.log('ENSAYO: nada escrito.'); return; }
  await prisma.pagoCorte.create({ data: {
    fecha: new Date('2026-11-23T00:00:00Z'), beneficiario: fer.nombre, montoTotal: new Prisma.Decimal(29_000), cortadorId: fer.id,
    notas: 'AJUSTE, no es un pago: diferencia a favor del taller en cortes anteriores al 5-nov (Fer no la cobró). Bruno 23-nov.',
    creadoPor: 'Bruno Arevalo' } });
  console.log(`  ✅ ajuste $29.000 · saldo pendiente hoy: $${await saldo()}`);
  await prisma.$disconnect();
})();
