// Bruno 23-nov: «lo importante son los ajustes, y que los pagos den lo que dice dashboard, muchos son ajustes también,
// pq nunca Fer cobra lo que trabaja». ⇒ Cada pago de Fernando en la app queda con el MONTO y la FECHA del dashboard
// (la plata que salió), y la diferencia con lo que la app tenía pasa a un AJUSTE (PagoCorte a cuenta, notas «AJUSTE»),
// como el de $29.000. El saldo NO cambia: sigue en lo que pide Fer ($150.900).
//   npx tsx --env-file=.env prisma/fernando-pagos-como-dashboard-23nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { CORTE_COBRABLE } from '../lib/produccion/cuenta-cortador';
const APLICAR = process.argv.includes('--aplicar');
const d = (s: string) => new Date(`${s}T00:00:00Z`);
// app (fecha, monto) → dashboard (fecha, monto)
const CAMBIOS = [
  { app: ['2026-06-26', 48_900], dash: ['2026-07-04', 71_000] },
  { app: ['2026-07-07', 78_300], dash: ['2026-07-07', 26_850] },
  { app: ['2026-07-16', 50_000], dash: ['2026-07-16', 60_000] },
  { app: ['2026-08-19', 34_200], dash: ['2026-08-19', 20_000] },
  { app: ['2026-10-03', 134_700], dash: ['2026-10-03', 130_400] },
] as const;
// ajustes por período (lo que la app tenía de más contra el dashboard), con la fecha del último pago del período
const AJUSTES = [
  { fecha: '2026-07-16', monto: 19_350, que: 'junio-julio (pagos del 04/07, 07/07 y 16/07)' },
  { fecha: '2026-08-19', monto: 14_200, que: 'pago del 19/08' },
  { fecha: '2026-10-03', monto: 4_300, que: 'pago del 03/10' },
] as const;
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
  if (antes !== 150_900) throw new Error('esperaba $150.900');
  const neto = CAMBIOS.reduce((s, c) => s + c.app[1] - c.dash[1], 0);
  const aj = AJUSTES.reduce((s, a) => s + a.monto, 0);
  if (neto !== aj) throw new Error(`no cierra: diferencia ${neto} vs ajustes ${aj}`);
  const filas = [];
  for (const c of CAMBIOS) {
    const p = await prisma.pagoCorte.findFirst({ where: { cortadorId: fer.id, fecha: { gte: d(c.app[0]), lt: new Date(d(c.app[0]).getTime() + 864e5) }, montoTotal: c.app[1] } });
    if (!p) throw new Error(`no encuentro el pago ${c.app[0]} $${c.app[1]}`);
    filas.push({ p, c });
    console.log(`  ${c.app[0]} $${c.app[1]} → ${c.dash[0]} $${c.dash[1]}`);
  }
  for (const a of AJUSTES) console.log(`  + AJUSTE ${a.fecha} $${a.monto} (${a.que})`);
  if (!APLICAR) { console.log('ENSAYO: nada escrito.'); return; }
  await prisma.$transaction(async (tx) => {
    for (const { p, c } of filas) {
      await tx.pagoCorte.update({ where: { id: p.id }, data: {
        fecha: d(c.dash[0]), montoTotal: new Prisma.Decimal(c.dash[1]),
        notas: `${p.notas ? p.notas + ' · ' : ''}Monto y fecha del dashboard (antes ${c.app[0]} $${c.app[1]}). Bruno 23-nov.` } });
    }
    for (const a of AJUSTES) {
      await tx.pagoCorte.create({ data: {
        fecha: d(a.fecha), beneficiario: fer.nombre, montoTotal: new Prisma.Decimal(a.monto), cortadorId: fer.id, creadoPor: 'Bruno Arevalo',
        notas: `AJUSTE, no es un pago: Fer cobró menos de lo trabajado, ${a.que}. Los pagos quedan como el dashboard. Bruno 23-nov.` } });
    }
  });
  console.log(`  ✅ saldo después: $${await saldo()}`);
  await prisma.$disconnect();
})();
