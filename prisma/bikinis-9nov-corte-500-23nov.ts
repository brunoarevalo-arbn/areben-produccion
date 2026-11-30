// Bruno 23-nov: Fer cobra las 120 bikinis del corte del 9-nov a $500 (estaban validadas a $450) — «ya fue, no cambia
// mucho». Sube el corte de esas 120 a $500/u y deja constancia en EdicionCorte (como la edición de un corte en la app):
//   FLONAR-001 40 u · CAMROS-001 60 u · FLOVIO-001 sólo su Lote 2 (20 u del 9-nov; las 20 del 20-oct siguen a $450).
//   npx tsx --env-file=.env prisma/bikinis-9nov-corte-500-23nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
const APLICAR = process.argv.includes('--aplicar');
const CAMBIOS = [
  { sku: 'ZAT-BIK-FLONAR-001', antes: 18_000, despues: 20_000, nota: '40 u × $500 (corte 9-nov)' },
  { sku: 'ZAT-BIK-CAMROS-001', antes: 27_000, despues: 30_000, nota: '60 u × $500 (corte 9-nov)' },
  { sku: 'ZAT-BIK-FLOVIO-001', antes: 18_000, despues: 19_000, nota: '20 u × $450 (corte 20-oct) + 20 u × $500 (Lote 2, corte 9-nov)' },
];
(async () => {
  const bruno = await prisma.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  const plan = [];
  for (const c of CAMBIOS) {
    const o = await prisma.ordenProduccion.findUnique({ where: { sku: c.sku } });
    if (!o || o.corteEstado !== 'validado' || Number(o.costoCorte) !== c.antes) throw new Error(`${c.sku}: estado inesperado ($${o && Number(o.costoCorte)})`);
    plan.push({ c, o });
    console.log(`  ${c.sku} $${c.antes} → $${c.despues} · ${c.nota}${o.pagoCorteId ? ' · ⚠️ imputado a un pago' : ''}`);
  }
  if (!APLICAR) { console.log('ENSAYO: nada escrito.'); return; }
  await prisma.$transaction(async (tx) => {
    for (const { c, o } of plan) {
      const fd = (o.fichaCorteData ?? {}) as Record<string, unknown>;
      await tx.ordenProduccion.update({ where: { id: o.id }, data: { costoCorte: new Prisma.Decimal(c.despues),
        ...(c.sku !== 'ZAT-BIK-FLOVIO-001' ? { fichaCorteData: { ...fd, costoCorte: 500 } } : {}) } });
      await tx.edicionCorte.create({ data: { ordenId: o.id, pagoCorteId: o.pagoCorteId, usuario: bruno!.nombre,
        detalle: `costoCorte $${c.antes} → $${c.despues} · ${c.nota} (Bruno 23-nov: Fer cobra $500)` } });
    }
  });
  for (const c of CAMBIOS) { const o = await prisma.ordenProduccion.findUnique({ where: { sku: c.sku } }); console.log('  ✅', c.sku, o!.corteEstado, `$${Number(o!.costoCorte)}`); }
  const fer = await prisma.cortador.findFirst({ where: { nombre: 'Fernando' } });
  const v = await prisma.ordenProduccion.aggregate({ where: { cortadorId: fer!.id, corteEstado: 'validado' }, _sum: { costoCorte: true } });
  const pg = await prisma.pagoCorte.aggregate({ where: { cortadorId: fer!.id }, _sum: { montoTotal: true } });
  console.log(`  Cuenta Fernando: validado $${Number(v._sum.costoCorte)} − pagado $${Number(pg._sum.montoTotal)} = saldo $${Number(v._sum.costoCorte) - Number(pg._sum.montoTotal)}`);
  await prisma.$disconnect();
})();
