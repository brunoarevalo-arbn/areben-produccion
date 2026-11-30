// Bruno 23-nov: «validá las bermudas y los shorts». Misma lógica que POST /api/produccion/cola/[id]/validar-corte
// (costoCorte = precio de la ficha × cantidad cortada, corteEstado 'validado'), para las 8 órdenes de Fernando:
// 4 bermudas STU-BER-* (62 lisas a $450 + 90 con recortes a $500) y 4 shorts ZAT-SHB-* (36 a $500).
//   npx tsx --env-file=.env prisma/validar-bermudas-shorts-23nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { cantidadCortada } from '../lib/produccion/cantidades';
const APLICAR = process.argv.includes('--aplicar');
const ESPERADO = 27_900 + 45_000 + 18_000;
(async () => {
  const ops = await prisma.ordenProduccion.findMany({ where: { OR: [{ sku: { startsWith: 'STU-BER-' } }, { sku: { startsWith: 'ZAT-SHB-' } }] } });
  if (ops.length !== 8) throw new Error(`esperaba 8 órdenes, hay ${ops.length}`);
  const plan = ops.map((o) => {
    const fd = o.fichaCorteData as Record<string, unknown> | null;
    // Los shorts ya tienen la ficha de tela (21-nov, fichas-bikinis-estandar) ⇒ la pantalla ⛔ ofrece «Validar»; se escribe lo
    // mismo que escribe carga-tizada al guardar la ficha: costoCorte = precio × cortado y corteEstado 'validado'.
    if (o.fichaCorteCargada !== o.sku.startsWith('ZAT-SHB-') || o.corteEstado !== 'cargado' || fd?.modoCosto !== 'unidad' || Number(o.costoCorte) !== 0 || o.pagoCorteId) throw new Error(`${o.sku}: estado inesperado`);
    const precio = Number(fd?.costoCorte) || 0;
    const n = cantidadCortada(o);
    return { o, precio, n, total: precio * n, fecha: typeof fd?.fechaCorte === 'string' ? new Date(`${fd.fechaCorte}T12:00:00Z`) : o.fechaCorte };
  });
  for (const p of plan) console.log(`  ${p.o.sku} ${p.n} u × $${p.precio} = $${p.total}`);
  const total = plan.reduce((s, p) => s + p.total, 0);
  console.log(`  TOTAL $${total}`);
  if (total !== ESPERADO) throw new Error(`esperaba $${ESPERADO}`);
  const fer = await prisma.cortador.findFirst({ where: { nombre: 'Fernando' } });
  if (plan.some((p) => p.o.cortadorId !== fer?.id)) throw new Error('no son todas de Fernando');
  if (!APLICAR) { console.log('ENSAYO: nada escrito.'); return; }
  await prisma.$transaction(async (tx) => {
    for (const p of plan) await tx.ordenProduccion.update({ where: { id: p.o.id },
      data: { costoCorte: new Prisma.Decimal(p.total), corteEstado: 'validado', cortador: fer!.nombre, fechaCorte: p.fecha } });
  });
  const re = await prisma.ordenProduccion.findMany({ where: { id: { in: ops.map((o) => o.id) } } });
  for (const o of re) console.log('  ✅', o.sku, o.corteEstado, `$${Number(o.costoCorte)}`, o.fechaCorte?.toISOString().slice(0, 10));
  const validado = await prisma.ordenProduccion.aggregate({ where: { cortadorId: fer!.id, corteEstado: 'validado' }, _sum: { costoCorte: true } });
  const pagado = await prisma.pagoCorte.aggregate({ where: { cortadorId: fer!.id }, _sum: { montoTotal: true } });
  console.log(`  Cuenta Fernando: validado $${Number(validado._sum.costoCorte)} − pagado $${Number(pagado._sum.montoTotal)} = saldo $${Number(validado._sum.costoCorte) - Number(pagado._sum.montoTotal)}`);
  await prisma.$disconnect();
})();
