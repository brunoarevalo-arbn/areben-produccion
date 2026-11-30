// Bruno 29-nov: «mario ya fue pagado, fernando todavía no».
// Las 5 boxy de Mario (27-nov, $500/u, cargadas por boxy-cortes-24-27nov.ts) se VALIDAN como validar-corte
// (costoCorte = precio × cortado, corteEstado 'validado') y se carga el PAGO imputado a esas órdenes ($70.000).
// Fecha y medio del pago: ⛔ los dijo Bruno ⇒ fecha = día de la carga, anotado en notas.
// La boxy roja de Fernando ⛔ se toca.
//   npx tsx --env-file=.env prisma/mario-valida-y-pago-boxy-29nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { cantidadCortada } from '../lib/produccion/cantidades';
import { CORTE_COBRABLE } from '../lib/produccion/cuenta-cortador';
const APLICAR = process.argv.includes('--aplicar');
const ESPERADO = 70_000;
(async () => {
  const mario = await prisma.cortador.findFirst({ where: { nombre: 'Mario' } });
  if (!mario) throw new Error('sin Mario');
  if (await prisma.pagoCorte.findFirst({ where: { cortadorId: mario.id } })) throw new Error('Mario ya tiene un pago cargado');
  const ops = await prisma.ordenProduccion.findMany({ where: { cortadorId: mario.id } });
  if (ops.length !== 5) throw new Error(`esperaba 5 órdenes de Mario, hay ${ops.length}`);
  const plan = ops.map((o) => {
    const fd = o.fichaCorteData as Record<string, unknown> | null;
    if (o.corteEstado !== 'cargado' || fd?.modoCosto !== 'unidad' || Number(o.costoCorte) !== 0 || o.pagoCorteId) throw new Error(`${o.sku}: estado inesperado`);
    const precio = Number(fd?.costoCorte) || 0;
    const n = cantidadCortada(o);
    return { o, precio, n, total: precio * n };
  });
  for (const p of plan) console.log(`  ${p.o.sku} ${p.n} u × $${p.precio} = $${p.total}`);
  const total = plan.reduce((s, p) => s + p.total, 0);
  console.log(`  TOTAL $${total}`);
  if (total !== ESPERADO) throw new Error(`esperaba $${ESPERADO}`);
  const saldo = async () => {
    const c = await prisma.ordenProduccion.aggregate({ where: { cortadorId: mario.id, ...CORTE_COBRABLE }, _sum: { costoCorte: true } });
    const p = await prisma.pagoCorte.aggregate({ where: { cortadorId: mario.id }, _sum: { montoTotal: true } });
    return Number(c._sum.costoCorte ?? 0) - Number(p._sum.montoTotal ?? 0);
  };
  if (!APLICAR) { console.log('ENSAYO: nada escrito.'); await prisma.$disconnect(); return; }
  await prisma.$transaction(async (tx) => {
    for (const p of plan) await tx.ordenProduccion.update({ where: { id: p.o.id },
      data: { costoCorte: new Prisma.Decimal(p.total), corteEstado: 'validado' } });
    await tx.pagoCorte.create({ data: {
      fecha: new Date(), beneficiario: mario.nombre, montoTotal: new Prisma.Decimal(total), cortadorId: mario.id,
      notas: 'Boxy 27-nov (5 cortes, 140 u × $500). Bruno 29-nov: «mario ya fue pagado» — fecha y medio del pago ¿?',
      creadoPor: 'Bruno Arevalo', ordenes: { connect: plan.map((p) => ({ id: p.o.id })) } } });
  });
  const re = await prisma.ordenProduccion.findMany({ where: { cortadorId: mario.id } });
  for (const o of re) console.log('  ✅', o.sku, o.corteEstado, `$${Number(o.costoCorte)}`, o.pagoCorteId ? 'pagado' : '⛔ sin pago');
  console.log(`  Cuenta Mario: saldo $${await saldo()}`);
  await prisma.$disconnect();
})();
